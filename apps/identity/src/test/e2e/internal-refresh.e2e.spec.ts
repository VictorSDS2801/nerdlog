import type { Server } from 'node:http';

import type { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { verify } from 'jsonwebtoken';
import type { JwtPayload } from 'jsonwebtoken';
import type { Model } from 'mongoose';
import request from 'supertest';

import { AppModule } from '../../app.module';
import { RefreshTokenDocument } from '../../modules/auth/infrastructure/persistence/refresh-token.schema';
import { UserDocument } from '../../modules/users/infrastructure/persistence/user.schema';
import { TEST_INTERNAL_API_KEY, TEST_JWT_SECRET } from '../setup-env';

interface SessionBody {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: { id: string; username: string };
}

interface ErrorBody {
  code: string;
  message: string;
}

const credentials = {
  email: 'victor@example.com',
  username: 'victor',
  password: 'correct horse battery',
};

function bodyOf<T>(response: { body: unknown }): T {
  return response.body as T;
}

describe('POST /internal/auth/refresh and /logout (e2e)', () => {
  let app: INestApplication;
  let users: Model<UserDocument>;
  let refreshTokens: Model<RefreshTokenDocument>;

  const post = (path: string, body: object, key: string | null = TEST_INTERNAL_API_KEY) => {
    const req = request(app.getHttpServer() as Server).post(path);
    return key === null ? req.send(body) : req.set('x-internal-key', key).send(body);
  };
  const refresh = (refreshToken: string) => post('/internal/auth/refresh', { refreshToken });
  const logout = (refreshToken: string) => post('/internal/auth/logout', { refreshToken });
  const startSession = async (): Promise<SessionBody> =>
    bodyOf<SessionBody>(
      await post('/internal/auth/login', {
        email: credentials.email,
        password: credentials.password,
      }).expect(200),
    );

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    users = app.get<Model<UserDocument>>(getModelToken(UserDocument.name), { strict: false });
    refreshTokens = app.get<Model<RefreshTokenDocument>>(getModelToken(RefreshTokenDocument.name), {
      strict: false,
    });
    await Promise.all([users.init(), refreshTokens.init()]);
  });

  beforeEach(async () => {
    await Promise.all([users.deleteMany({}), refreshTokens.deleteMany({})]);
    await post('/internal/users', credentials).expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  it('rotates the refresh token and returns a new, valid session', async () => {
    const first = await startSession();

    const response = await refresh(first.refreshToken);
    const second = bodyOf<SessionBody>(response);

    expect(response.status).toBe(200);
    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(second.tokenType).toBe('Bearer');
    expect(second.expiresIn).toBe(900);
    expect(second.user.id).toBe(first.user.id);
    expect(new Date(second.refreshTokenExpiresAt).getTime()).toBeGreaterThan(Date.now());

    const payload = verify(second.accessToken, TEST_JWT_SECRET, {
      algorithms: ['HS256'],
    }) as JwtPayload;
    expect(payload.sub).toBe(first.user.id);
  });

  it('stores only a hash of the refresh token', async () => {
    const session = await startSession();

    const stored = await refreshTokens.findOne({}).lean<RefreshTokenDocument>().exec();

    expect(stored?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored?.tokenHash).not.toBe(session.refreshToken);
  });

  it('answers 401 INVALID_REFRESH_TOKEN for an unknown token', async () => {
    const response = await refresh('not-a-real-token');

    expect(response.status).toBe(401);
    expect(bodyOf<ErrorBody>(response).code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('answers 401 INVALID_REFRESH_TOKEN for an expired token', async () => {
    const session = await startSession();
    await refreshTokens.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });

    const response = await refresh(session.refreshToken);

    expect(response.status).toBe(401);
    expect(bodyOf<ErrorBody>(response).code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('revokes the whole family when an old token is replayed', async () => {
    const first = await startSession();
    const second = bodyOf<SessionBody>(await refresh(first.refreshToken).expect(200));
    await refreshTokens.updateMany(
      { usedAt: { $ne: null } },
      { $set: { usedAt: new Date(Date.now() - 60_000) } },
    );

    const replay = await refresh(first.refreshToken);
    const afterReplay = await refresh(second.refreshToken);

    expect(replay.status).toBe(401);
    expect(bodyOf<ErrorBody>(replay).code).toBe('INVALID_REFRESH_TOKEN');
    expect(afterReplay.status).toBe(401);
  });

  it('keeps the session alive when the old token is replayed right away', async () => {
    const first = await startSession();
    const second = bodyOf<SessionBody>(await refresh(first.refreshToken).expect(200));

    const replay = await refresh(first.refreshToken);
    const afterReplay = await refresh(second.refreshToken);

    expect(replay.status).toBe(401);
    expect(afterReplay.status).toBe(200);
  });

  it('lets only one of two simultaneous refreshes through and keeps the session', async () => {
    const session = await startSession();

    const [a, b] = await Promise.all([
      refresh(session.refreshToken),
      refresh(session.refreshToken),
    ]);

    expect([a.status, b.status].sort()).toEqual([200, 401]);
    const winner = bodyOf<SessionBody>(a.status === 200 ? a : b);
    await refresh(winner.refreshToken).expect(200);
  });

  it('answers VALIDATION_FAILED when the token is missing', async () => {
    const response = await post('/internal/auth/refresh', {});

    expect(response.status).toBe(400);
    expect(bodyOf<ErrorBody>(response).code).toBe('VALIDATION_FAILED');
  });

  it('rejects refresh and logout without the internal key', async () => {
    const session = await startSession();

    const refreshResponse = await post(
      '/internal/auth/refresh',
      { refreshToken: session.refreshToken },
      null,
    );
    const logoutResponse = await post(
      '/internal/auth/logout',
      { refreshToken: session.refreshToken },
      null,
    );

    expect(refreshResponse.status).toBe(401);
    expect(bodyOf<ErrorBody>(refreshResponse).code).toBe('INVALID_INTERNAL_KEY');
    expect(logoutResponse.status).toBe(401);
  });

  it('logs out with 204 and the token stops working', async () => {
    const session = await startSession();

    const response = await logout(session.refreshToken);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect((await refresh(session.refreshToken)).status).toBe(401);
  });

  it('logs out the whole chain of rotated tokens', async () => {
    const first = await startSession();
    const second = bodyOf<SessionBody>(await refresh(first.refreshToken).expect(200));

    await logout(second.refreshToken).expect(204);

    expect((await refresh(second.refreshToken)).status).toBe(401);
  });

  it('answers 204 when logging out with an unknown token', async () => {
    await logout('not-a-real-token').expect(204);
  });

  it('does not affect other sessions when one logs out', async () => {
    const first = await startSession();
    const other = await startSession();

    await logout(first.refreshToken).expect(204);

    expect((await refresh(other.refreshToken)).status).toBe(200);
  });
});
