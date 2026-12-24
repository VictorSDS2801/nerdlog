import { SessionService } from '../../../../modules/auth/application/services/session.service';
import { SignUpService } from '../../../../modules/auth/application/services/sign-up.service';
import { RegistrationService } from '../../../../modules/users/application/services/registration.service';
import {
  EmailAlreadyInUseError,
  InvalidPasswordLengthError,
} from '../../../../modules/users/domain/errors/user.errors';
import { AppConfig } from '../../../../shared/config/app-config';
import {
  FakeAccessTokenIssuer,
  FakePasswordHasher,
  FakeRefreshTokenGenerator,
  InMemoryRefreshTokenRepository,
  InMemoryUserRepository,
} from '../../../support/fakes';

describe('SignUpService', () => {
  const input = { email: 'victor@example.com', username: 'victor', password: 'correct horse' };
  let users: InMemoryUserRepository;
  let refreshTokens: InMemoryRefreshTokenRepository;
  let service: SignUpService;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    refreshTokens = new InMemoryRefreshTokenRepository();
    const registration = new RegistrationService(users, new FakePasswordHasher());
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
    service = new SignUpService(registration, sessions);
  });

  it('registers the user and starts a session', async () => {
    const session = await service.signUp(input);

    expect(session.user.email).toBe('victor@example.com');
    expect(session.user.username).toBe('victor');
    expect(session.accessToken).toBe(`access-for-${session.user.id}`);
    expect(session.refreshToken).toBe('raw-token-1');
  });

  it('stores the user and exactly one refresh token', async () => {
    await service.signUp(input);

    expect(users.saved).toHaveLength(1);
    expect(refreshTokens.tokens).toHaveLength(1);
  });

  it('starts no session when the e-mail is already in use', async () => {
    await service.signUp(input);

    await expect(service.signUp({ ...input, username: 'other' })).rejects.toBeInstanceOf(
      EmailAlreadyInUseError,
    );

    expect(users.saved).toHaveLength(1);
    expect(refreshTokens.tokens).toHaveLength(1);
  });

  it('creates nothing when the password is invalid', async () => {
    await expect(service.signUp({ ...input, password: 'short' })).rejects.toBeInstanceOf(
      InvalidPasswordLengthError,
    );

    expect(users.saved).toHaveLength(0);
    expect(refreshTokens.tokens).toHaveLength(0);
  });
});
