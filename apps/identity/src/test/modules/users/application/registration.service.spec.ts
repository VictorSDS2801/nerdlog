import { PasswordHasher } from '../../../../modules/users/application/ports/password-hasher';
import { RegistrationService } from '../../../../modules/users/application/services/registration.service';
import { User } from '../../../../modules/users/domain/entities/user.entity';
import {
  EmailAlreadyInUseError,
  InvalidEmailError,
  InvalidPasswordLengthError,
  ReservedUsernameError,
  UsernameAlreadyInUseError,
} from '../../../../modules/users/domain/errors/user.errors';
import { UserRepository } from '../../../../modules/users/domain/repositories/user.repository';

class InMemoryUserRepository extends UserRepository {
  readonly saved: User[] = [];

  override findById(id: string): Promise<User | null> {
    return Promise.resolve(this.saved.find((user) => user.id === id) ?? null);
  }

  override findByEmail(email: string): Promise<User | null> {
    return Promise.resolve(this.saved.find((user) => user.email === email) ?? null);
  }

  override findByUsername(username: string): Promise<User | null> {
    return Promise.resolve(this.saved.find((user) => user.username === username) ?? null);
  }

  override save(user: User): Promise<void> {
    this.saved.push(user);
    return Promise.resolve();
  }
}

class CountingPasswordHasher extends PasswordHasher {
  calls = 0;

  override hash(plain: string): Promise<string> {
    this.calls += 1;
    return Promise.resolve(`hashed:${plain}`);
  }

  override verify(hash: string, plain: string): Promise<boolean> {
    return Promise.resolve(hash === `hashed:${plain}`);
  }
}

describe('RegistrationService', () => {
  let users: InMemoryUserRepository;
  let hasher: CountingPasswordHasher;
  let service: RegistrationService;

  const input = { email: 'victor@example.com', username: 'victor', password: 'correct horse' };

  beforeEach(() => {
    users = new InMemoryUserRepository();
    hasher = new CountingPasswordHasher();
    service = new RegistrationService(users, hasher);
  });

  it('registers a user with normalized fields and a hashed password', async () => {
    const user = await service.register({
      email: '  Victor@Example.com ',
      username: 'Victor',
      password: 'correct horse',
    });

    expect(user.email).toBe('victor@example.com');
    expect(user.username).toBe('victor');
    expect(user.passwordHash).toBe('hashed:correct horse');
    expect(users.saved).toEqual([user]);
  });

  it('never stores the plain password', async () => {
    const user = await service.register(input);

    expect(user.passwordHash).not.toBe(input.password);
    expect(JSON.stringify(user)).not.toContain(`"${input.password}"`);
  });

  it('rejects an invalid e-mail before hashing', async () => {
    await expect(service.register({ ...input, email: 'nope' })).rejects.toBeInstanceOf(
      InvalidEmailError,
    );

    expect(hasher.calls).toBe(0);
    expect(users.saved).toHaveLength(0);
  });

  it('rejects a reserved username before hashing', async () => {
    await expect(service.register({ ...input, username: 'admin' })).rejects.toBeInstanceOf(
      ReservedUsernameError,
    );

    expect(hasher.calls).toBe(0);
  });

  it('rejects a password outside the length limits before hashing', async () => {
    await expect(service.register({ ...input, password: 'short' })).rejects.toBeInstanceOf(
      InvalidPasswordLengthError,
    );

    expect(hasher.calls).toBe(0);
  });

  it('rejects an e-mail already in use, ignoring case, without hashing again', async () => {
    await service.register(input);

    await expect(
      service.register({ ...input, email: 'VICTOR@example.com', username: 'other' }),
    ).rejects.toBeInstanceOf(EmailAlreadyInUseError);

    expect(hasher.calls).toBe(1);
    expect(users.saved).toHaveLength(1);
  });

  it('rejects a username already in use, ignoring case, without hashing again', async () => {
    await service.register(input);

    await expect(
      service.register({ ...input, email: 'other@example.com', username: 'VICTOR' }),
    ).rejects.toBeInstanceOf(UsernameAlreadyInUseError);

    expect(hasher.calls).toBe(1);
    expect(users.saved).toHaveLength(1);
  });
});
