import type { Server } from 'node:http';

import { sessionSchema } from '@nerdlog/contracts';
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

interface ErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

const credentials = {
  email: 'victor@example.com',
  username: 'victor',
  password: 'correct horse battery',
};

describe('POST /internal/auth/register (e2e)', () => {
  let app: INestApplication;
  let users: Model<UserDocument>;
  let refreshTokens: Model<RefreshTokenDocument>;

  const post = (path: string, body: object, key: string | null = TEST_INTERNAL_API_KEY) => {
    const req = request(app.getHttpServer() as Server).post(path);
    return key === null ? req.send(body) : req.set('x-internal-key', key).send(body);
  };
  const register = (body: object, key: string | null = TEST_INTERNAL_API_KEY) =>
    post('/internal/auth/register', body, key);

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
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates the user and returns a session that follows the contract', async () => {
    const response = await register(credentials);
    const body: unknown = response.body;

    expect(response.status).toBe(201);
    const session = sessionSchema.parse(body);
    // Parsing drops unknown fields, so equality proves nothing outside the contract leaks.
    expect(session).toEqual(body);
    expect(session.user.email).toBe('victor@example.com');
    expect(session.user.username).toBe('victor');
    expect(session.tokenType).toBe('Bearer');
    expect(session.expiresIn).toBe(900);
    expect(session.refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const payload = verify(session.accessToken, TEST_JWT_SECRET, {
      algorithms: ['HS256'],
    }) as JwtPayload;
    expect(payload.sub).toBe(session.user.id);
  });

  it('returns a session that can be refreshed', async () => {
    const session = sessionSchema.parse((await register(credentials)).body);

    const response = await post('/internal/auth/refresh', { refreshToken: session.refreshToken });

    expect(response.status).toBe(200);
  });

  it('creates an account that can log in with the chosen password', async () => {
    await register(credentials).expect(201);

    const response = await post('/internal/auth/login', {
      email: credentials.email,
      password: credentials.password,
    });

    expect(response.status).toBe(200);
  });

  it('answers 409 EMAIL_ALREADY_IN_USE and starts no second session', async () => {
    await register(credentials).expect(201);

    const response = await register({ ...credentials, username: 'other' });

    expect(response.status).toBe(409);
    expect((response.body as ErrorBody).code).toBe('EMAIL_ALREADY_IN_USE');
    await expect(refreshTokens.countDocuments()).resolves.toBe(1);
  });

  it('answers 409 USERNAME_ALREADY_IN_USE and starts no second session', async () => {
    await register(credentials).expect(201);

    const response = await register({ ...credentials, email: 'other@example.com' });

    expect(response.status).toBe(409);
    expect((response.body as ErrorBody).code).toBe('USERNAME_ALREADY_IN_USE');
    await expect(refreshTokens.countDocuments()).resolves.toBe(1);
  });

  it('answers PASSWORD_LENGTH_INVALID and creates nothing', async () => {
    const response = await register({ ...credentials, password: 'short' });

    expect(response.status).toBe(400);
    expect((response.body as ErrorBody).code).toBe('PASSWORD_LENGTH_INVALID');
    await expect(users.countDocuments()).resolves.toBe(0);
    await expect(refreshTokens.countDocuments()).resolves.toBe(0);
  });

  it('answers VALIDATION_FAILED for missing and for unknown fields', async () => {
    const missing = await register({ email: credentials.email });
    const unknown = await register({ ...credentials, role: 'admin' });

    expect(missing.status).toBe(400);
    expect((missing.body as ErrorBody).code).toBe('VALIDATION_FAILED');
    expect(unknown.status).toBe(400);
    expect((unknown.body as ErrorBody).code).toBe('VALIDATION_FAILED');
  });

  it('rejects a request without the internal key', async () => {
    const response = await register(credentials, null);

    expect(response.status).toBe(401);
    expect((response.body as ErrorBody).code).toBe('INVALID_INTERNAL_KEY');
    await expect(users.countDocuments()).resolves.toBe(0);
  });
});
