import type { Server } from 'node:http';

import type { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { verify } from 'jsonwebtoken';
import type { JwtPayload } from 'jsonwebtoken';
import type { Model } from 'mongoose';
import request from 'supertest';

import { AppModule } from '../../app.module';
import { ACCESS_TOKEN_ISSUER } from '../../modules/auth/infrastructure/security/jwt-access-token.issuer';
import { UserDocument } from '../../modules/users/infrastructure/persistence/user.schema';
import { TEST_INTERNAL_API_KEY, TEST_JWT_SECRET } from '../setup-env';

interface LoginBody {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: { id: string; email: string; username: string; createdAt: string };
}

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

function bodyOf<T>(response: { body: unknown }): T {
  return response.body as T;
}

describe('POST /internal/auth/login (e2e)', () => {
  let app: INestApplication;
  let model: Model<UserDocument>;

  const post = (path: string, body: object, key: string | null = TEST_INTERNAL_API_KEY) => {
    const req = request(app.getHttpServer() as Server).post(path);
    return key === null ? req.send(body) : req.set('x-internal-key', key).send(body);
  };
  const login = (body: object, key: string | null = TEST_INTERNAL_API_KEY) =>
    post('/internal/auth/login', body, key);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    model = app.get<Model<UserDocument>>(getModelToken(UserDocument.name), { strict: false });
    await model.init();
  });

  beforeEach(async () => {
    await model.deleteMany({});
    await post('/internal/users', credentials).expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  it('logs in and returns a verifiable access token', async () => {
    const response = await login({ email: credentials.email, password: credentials.password });
    const body = bodyOf<LoginBody>(response);

    expect(response.status).toBe(200);
    expect(body.tokenType).toBe('Bearer');
    expect(body.expiresIn).toBe(900);
    expect(body.refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(new Date(body.refreshTokenExpiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(body.user.username).toBe('victor');
    expect(body.user).not.toHaveProperty('passwordHash');

    const payload = verify(body.accessToken, TEST_JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: ACCESS_TOKEN_ISSUER,
    }) as JwtPayload;
    expect(payload.sub).toBe(body.user.id);
    expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBe(900);
  });

  it('accepts the e-mail in any case', async () => {
    const response = await login({ email: 'VICTOR@Example.com', password: credentials.password });

    expect(response.status).toBe(200);
  });

  it('answers 401 INVALID_CREDENTIALS for a wrong password', async () => {
    const response = await login({ email: credentials.email, password: 'wrong password' });

    expect(response.status).toBe(401);
    expect(bodyOf<ErrorBody>(response).code).toBe('INVALID_CREDENTIALS');
  });

  it('answers an unknown e-mail exactly like a wrong password', async () => {
    const wrongPassword = await login({ email: credentials.email, password: 'wrong password' });
    const unknownEmail = await login({ email: 'nobody@example.com', password: 'wrong password' });

    expect(unknownEmail.status).toBe(wrongPassword.status);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it('answers 401 INVALID_CREDENTIALS for a malformed e-mail', async () => {
    const response = await login({ email: 'not-an-email', password: credentials.password });

    expect(response.status).toBe(401);
    expect(bodyOf<ErrorBody>(response).code).toBe('INVALID_CREDENTIALS');
  });

  it('answers VALIDATION_FAILED when fields are missing', async () => {
    const response = await login({ email: credentials.email });

    expect(response.status).toBe(400);
    expect(bodyOf<ErrorBody>(response).code).toBe('VALIDATION_FAILED');
  });

  it('rejects a request without the internal key', async () => {
    const response = await login(
      { email: credentials.email, password: credentials.password },
      null,
    );

    expect(response.status).toBe(401);
    expect(bodyOf<ErrorBody>(response).code).toBe('INVALID_INTERNAL_KEY');
  });
});
