import { AccessTokenIssuer } from '../../../../modules/auth/application/ports/access-token-issuer';
import type { IssuedAccessToken } from '../../../../modules/auth/application/ports/access-token-issuer';
import { AuthenticationService } from '../../../../modules/auth/application/services/authentication.service';
import { InvalidCredentialsError } from '../../../../modules/auth/domain/errors/auth.errors';
import { PasswordHasher } from '../../../../modules/users/application/ports/password-hasher';
import { User } from '../../../../modules/users/domain/entities/user.entity';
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

class FakePasswordHasher extends PasswordHasher {
  hashCalls = 0;
  verifyCalls = 0;

  override hash(plain: string): Promise<string> {
    this.hashCalls += 1;
    return Promise.resolve(`hashed:${plain}`);
  }

  override verify(hash: string, plain: string): Promise<boolean> {
    this.verifyCalls += 1;
    return Promise.resolve(hash === `hashed:${plain}`);
  }
}

class FakeAccessTokenIssuer extends AccessTokenIssuer {
  readonly issuedFor: string[] = [];

  override issue(userId: string): IssuedAccessToken {
    this.issuedFor.push(userId);
    return { accessToken: `token-for-${userId}`, expiresInSeconds: 900 };
  }
}

describe('AuthenticationService', () => {
  const password = 'correct horse battery';
  let users: InMemoryUserRepository;
  let hasher: FakePasswordHasher;
  let tokens: FakeAccessTokenIssuer;
  let service: AuthenticationService;
  let registered: User;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    hasher = new FakePasswordHasher();
    tokens = new FakeAccessTokenIssuer();
    service = new AuthenticationService(users, hasher, tokens);
    registered = User.create({
      email: 'victor@example.com',
      username: 'victor',
      passwordHash: `hashed:${password}`,
    });
    await users.save(registered);
  });

  it('logs in with the correct credentials and issues an access token', async () => {
    const result = await service.login({ email: 'victor@example.com', password });

    expect(result.user.id).toBe(registered.id);
    expect(result.accessToken).toBe(`token-for-${registered.id}`);
    expect(result.expiresInSeconds).toBe(900);
  });

  it('accepts the e-mail in any case and with surrounding spaces', async () => {
    const result = await service.login({ email: '  VICTOR@Example.com ', password });

    expect(result.user.id).toBe(registered.id);
  });

  it('rejects a wrong password without issuing a token', async () => {
    await expect(
      service.login({ email: 'victor@example.com', password: 'wrong password' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(tokens.issuedFor).toHaveLength(0);
  });

  it('rejects an unknown e-mail with the same error', async () => {
    await expect(service.login({ email: 'nobody@example.com', password })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );

    expect(tokens.issuedFor).toHaveLength(0);
  });

  it('verifies against a dummy hash when the account does not exist', async () => {
    await service.login({ email: 'nobody@example.com', password }).catch(() => undefined);

    expect(hasher.hashCalls).toBe(1);
    expect(hasher.verifyCalls).toBe(1);
  });

  it('builds the dummy hash only once', async () => {
    await service.login({ email: 'one@example.com', password }).catch(() => undefined);
    await service.login({ email: 'two@example.com', password }).catch(() => undefined);

    expect(hasher.hashCalls).toBe(1);
    expect(hasher.verifyCalls).toBe(2);
  });

  it('treats a malformed e-mail as invalid credentials', async () => {
    await expect(service.login({ email: 'not-an-email', password })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
  });

  it('does not verify passwords outside the length limits', async () => {
    await expect(
      service.login({ email: 'victor@example.com', password: 'a'.repeat(129) }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(
      service.login({ email: 'victor@example.com', password: 'short' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(hasher.verifyCalls).toBe(0);
  });

  it('answers a wrong password and an unknown e-mail identically', async () => {
    const wrongPassword = await service
      .login({ email: 'victor@example.com', password: 'wrong password' })
      .catch((error: unknown) => error);
    const unknownEmail = await service
      .login({ email: 'nobody@example.com', password })
      .catch((error: unknown) => error);

    const expected = { code: 'INVALID_CREDENTIALS', message: 'E-mail or password is incorrect' };
    expect(wrongPassword).toMatchObject(expected);
    expect(unknownEmail).toMatchObject(expected);
  });
});
