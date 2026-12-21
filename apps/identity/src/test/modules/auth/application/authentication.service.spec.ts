import { AuthenticationService } from '../../../../modules/auth/application/services/authentication.service';
import { SessionService } from '../../../../modules/auth/application/services/session.service';
import { InvalidCredentialsError } from '../../../../modules/auth/domain/errors/auth.errors';
import { User } from '../../../../modules/users/domain/entities/user.entity';
import { AppConfig } from '../../../../shared/config/app-config';
import {
  FakeAccessTokenIssuer,
  FakePasswordHasher,
  FakeRefreshTokenGenerator,
  InMemoryRefreshTokenRepository,
  InMemoryUserRepository,
} from '../../../support/fakes';

describe('AuthenticationService', () => {
  const password = 'correct horse battery';
  let users: InMemoryUserRepository;
  let hasher: FakePasswordHasher;
  let refreshTokens: InMemoryRefreshTokenRepository;
  let service: AuthenticationService;
  let registered: User;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    hasher = new FakePasswordHasher();
    refreshTokens = new InMemoryRefreshTokenRepository();
    const sessions = new SessionService(
      users,
      refreshTokens,
      new FakeRefreshTokenGenerator(),
      new FakeAccessTokenIssuer(),
      AppConfig.fromEnv({
        MONGODB_URI: 'mongodb://localhost:27018/identity_db',
        INTERNAL_API_KEY: 'k'.repeat(32),
        JWT_SECRET: 'j'.repeat(32),
      }),
    );
    service = new AuthenticationService(users, hasher, sessions);
    registered = User.create({
      email: 'victor@example.com',
      username: 'victor',
      passwordHash: `hashed:${password}`,
    });
    await users.save(registered);
  });

  it('logs in with the correct credentials and starts a session', async () => {
    const session = await service.login({ email: 'victor@example.com', password });

    expect(session.user.id).toBe(registered.id);
    expect(session.accessToken).toBe(`access-for-${registered.id}`);
    expect(session.refreshToken).toBe('raw-token-1');
    expect(refreshTokens.tokens).toHaveLength(1);
  });

  it('accepts the e-mail in any case and with surrounding spaces', async () => {
    const session = await service.login({ email: '  VICTOR@Example.com ', password });

    expect(session.user.id).toBe(registered.id);
  });

  it('rejects a wrong password without starting a session', async () => {
    await expect(
      service.login({ email: 'victor@example.com', password: 'wrong password' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(refreshTokens.tokens).toHaveLength(0);
  });

  it('rejects an unknown e-mail with the same error', async () => {
    await expect(service.login({ email: 'nobody@example.com', password })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );

    expect(refreshTokens.tokens).toHaveLength(0);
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
