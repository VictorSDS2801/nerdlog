import { SessionService } from '../../../../modules/auth/application/services/session.service';
import { InvalidRefreshTokenError } from '../../../../modules/auth/domain/errors/auth.errors';
import { User } from '../../../../modules/users/domain/entities/user.entity';
import { AppConfig } from '../../../../shared/config/app-config';
import {
  FakeAccessTokenIssuer,
  FakeRefreshTokenGenerator,
  InMemoryRefreshTokenRepository,
  InMemoryUserRepository,
} from '../../../support/fakes';

const DAY_MS = 86_400_000;
const START = new Date('2026-01-01T00:00:00Z');

function advance(ms: number): void {
  jest.setSystemTime(new Date(Date.now() + ms));
}

describe('SessionService', () => {
  let users: InMemoryUserRepository;
  let refreshTokens: InMemoryRefreshTokenRepository;
  let service: SessionService;
  let user: User;

  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(START);

    users = new InMemoryUserRepository();
    refreshTokens = new InMemoryRefreshTokenRepository();
    service = new SessionService(
      users,
      refreshTokens,
      new FakeRefreshTokenGenerator(),
      new FakeAccessTokenIssuer(),
      AppConfig.fromEnv({
        MONGODB_URI: 'mongodb://localhost:27018/identity_db',
        INTERNAL_API_KEY: 'k'.repeat(32),
        JWT_SECRET: 'j'.repeat(32),
        REFRESH_TOKEN_TTL_DAYS: '30',
      }),
    );
    user = User.create({ email: 'victor@example.com', username: 'victor', passwordHash: 'hash' });
    await users.save(user);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('start', () => {
    it('starts a session with an access token and a refresh token', async () => {
      const session = await service.start(user);

      expect(session.user.id).toBe(user.id);
      expect(session.accessToken).toBe(`access-for-${user.id}`);
      expect(session.accessTokenExpiresInSeconds).toBe(900);
      expect(session.refreshToken).toBe('raw-token-1');
      expect(session.refreshTokenExpiresAt).toEqual(new Date(START.getTime() + 30 * DAY_MS));
    });

    it('stores only the hash of the refresh token', async () => {
      await service.start(user);

      expect(refreshTokens.tokens).toHaveLength(1);
      expect(refreshTokens.tokens[0]?.tokenHash).toBe('hash:raw-token-1');
      expect(JSON.stringify(refreshTokens.tokens)).not.toContain('"raw-token-1"');
    });

    it('puts each login in its own family', async () => {
      await service.start(user);
      await service.start(user);

      const families = new Set(refreshTokens.tokens.map((token) => token.familyId));
      expect(families.size).toBe(2);
    });
  });

  describe('refresh', () => {
    it('rotates the token inside the same family', async () => {
      const first = await service.start(user);
      advance(60_000);

      const second = await service.refresh(first.refreshToken);

      expect(second.refreshToken).not.toBe(first.refreshToken);
      expect(second.user.id).toBe(user.id);
      expect(second.accessToken).toBe(`access-for-${user.id}`);
      expect(second.refreshTokenExpiresAt).toEqual(
        new Date(START.getTime() + 60_000 + 30 * DAY_MS),
      );

      const [old, rotated] = refreshTokens.tokens;
      expect(old?.isUsed()).toBe(true);
      expect(rotated?.isUsed()).toBe(false);
      expect(rotated?.familyId).toBe(old?.familyId);
    });

    it('rejects an unknown token', async () => {
      await expect(service.refresh('nope')).rejects.toBeInstanceOf(InvalidRefreshTokenError);
    });

    it('rejects an expired token without revoking anything', async () => {
      const session = await service.start(user);
      advance(31 * DAY_MS);

      await expect(service.refresh(session.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
      expect(refreshTokens.tokens.some((token) => token.isRevoked())).toBe(false);
    });

    it('revokes the whole family when a used token is replayed after the grace window', async () => {
      const first = await service.start(user);
      const second = await service.refresh(first.refreshToken);
      advance(11_000);

      await expect(service.refresh(first.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
      await expect(service.refresh(second.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
    });

    it('rejects a replay inside the grace window but keeps the session alive', async () => {
      const first = await service.start(user);
      const second = await service.refresh(first.refreshToken);
      advance(5_000);

      await expect(service.refresh(first.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
      await expect(service.refresh(second.refreshToken)).resolves.toMatchObject({
        refreshToken: 'raw-token-3',
      });
    });

    it('revokes the family when the user no longer exists', async () => {
      const ghost = User.create({
        email: 'ghost@example.com',
        username: 'ghost',
        passwordHash: 'h',
      });
      const session = await service.start(ghost);

      await expect(service.refresh(session.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
      expect(refreshTokens.tokens.every((token) => token.isRevoked())).toBe(true);
    });
  });

  describe('end', () => {
    it('makes the refresh token unusable', async () => {
      const session = await service.start(user);

      await service.end(session.refreshToken);

      await expect(service.refresh(session.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
    });

    it('revokes the whole chain of rotated tokens', async () => {
      const first = await service.start(user);
      const second = await service.refresh(first.refreshToken);

      await service.end(second.refreshToken);

      expect(refreshTokens.tokens.every((token) => token.isRevoked())).toBe(true);
    });

    it('keeps other sessions of the same user alive', async () => {
      const first = await service.start(user);
      const other = await service.start(user);

      await service.end(first.refreshToken);

      await expect(service.refresh(other.refreshToken)).resolves.toMatchObject({
        user: { id: user.id },
      });
    });

    it('ignores unknown tokens', async () => {
      await expect(service.end('nope')).resolves.toBeUndefined();
    });
  });
});
