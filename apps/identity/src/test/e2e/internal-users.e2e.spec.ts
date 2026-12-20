import type { Server } from 'node:http';

import type { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Model } from 'mongoose';
import request from 'supertest';

import { AppModule } from '../../app.module';
import { UserDocument } from '../../modules/users/infrastructure/persistence/user.schema';
import { TEST_INTERNAL_API_KEY } from '../setup-env';

interface UserBody {
  id: string;
  email: string;
  username: string;
  createdAt: string;
}

interface ErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validBody = {
  email: 'victor@example.com',
  username: 'victor',
  password: 'correct horse battery',
};

function bodyOf<T>(response: { body: unknown }): T {
  return response.body as T;
}

describe('POST /internal/users (e2e)', () => {
  let app: INestApplication;
  let model: Model<UserDocument>;

  const register = (body: object, key: string | null = TEST_INTERNAL_API_KEY) => {
    const req = request(app.getHttpServer() as Server).post('/internal/users');
    return key === null ? req.send(body) : req.set('x-internal-key', key).send(body);
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    model = app.get<Model<UserDocument>>(getModelToken(UserDocument.name), { strict: false });
    await model.init();
  });

  beforeEach(async () => {
    await model.deleteMany({});
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects a request without the internal key', async () => {
    const response = await register(validBody, null);

    expect(response.status).toBe(401);
    expect(bodyOf<ErrorBody>(response).code).toBe('INVALID_INTERNAL_KEY');
    await expect(model.countDocuments()).resolves.toBe(0);
  });

  it('rejects a request with a wrong internal key', async () => {
    const response = await register(validBody, 'x'.repeat(40));

    expect(response.status).toBe(401);
    expect(bodyOf<ErrorBody>(response).code).toBe('INVALID_INTERNAL_KEY');
  });

  it('creates the user, normalizing the fields and never leaking secrets', async () => {
    const response = await register({
      email: ' Victor@Example.com ',
      username: 'Victor',
      password: 'correct horse battery',
    });
    const body = bodyOf<UserBody>(response);

    expect(response.status).toBe(201);
    expect(body.id).toMatch(UUID_PATTERN);
    expect(body.email).toBe('victor@example.com');
    expect(body.username).toBe('victor');
    expect(new Date(body.createdAt).toISOString()).toBe(body.createdAt);
    expect(body).not.toHaveProperty('password');
    expect(body).not.toHaveProperty('passwordHash');

    const stored = await model.findOne({ _id: body.id }).lean<UserDocument>().exec();
    expect(stored?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored?.passwordHash).not.toContain('correct horse');
  });

  it('answers VALIDATION_FAILED when fields are missing', async () => {
    const response = await register({ email: 'victor@example.com' });
    const body = bodyOf<ErrorBody>(response);
    const issues = body.details?.issues as { path: string }[];

    expect(response.status).toBe(400);
    expect(body.code).toBe('VALIDATION_FAILED');
    expect(issues.map((issue) => issue.path).sort()).toEqual(['password', 'username']);
  });

  it('answers VALIDATION_FAILED when there are unknown fields', async () => {
    const response = await register({ ...validBody, role: 'admin' });

    expect(response.status).toBe(400);
    expect(bodyOf<ErrorBody>(response).code).toBe('VALIDATION_FAILED');
  });

  it('answers EMAIL_INVALID for a malformed e-mail', async () => {
    const response = await register({ ...validBody, email: 'nope' });

    expect(response.status).toBe(400);
    expect(bodyOf<ErrorBody>(response).code).toBe('EMAIL_INVALID');
  });

  it('answers PASSWORD_LENGTH_INVALID with the limits', async () => {
    const response = await register({ ...validBody, password: 'short' });
    const body = bodyOf<ErrorBody>(response);

    expect(response.status).toBe(400);
    expect(body.code).toBe('PASSWORD_LENGTH_INVALID');
    expect(body.details).toEqual({ min: 8, max: 128 });
  });

  it('answers 409 EMAIL_ALREADY_IN_USE for a repeated e-mail', async () => {
    await register(validBody);

    const response = await register({ ...validBody, username: 'other' });

    expect(response.status).toBe(409);
    expect(bodyOf<ErrorBody>(response).code).toBe('EMAIL_ALREADY_IN_USE');
  });

  it('answers 409 USERNAME_ALREADY_IN_USE for a repeated username', async () => {
    await register(validBody);

    const response = await register({ ...validBody, email: 'other@example.com' });

    expect(response.status).toBe(409);
    expect(bodyOf<ErrorBody>(response).code).toBe('USERNAME_ALREADY_IN_USE');
  });

  it('lets only one of two simultaneous registrations through', async () => {
    const [first, second] = await Promise.all([register(validBody), register(validBody)]);

    expect([first.status, second.status].sort()).toEqual([201, 409]);
    await expect(model.countDocuments()).resolves.toBe(1);
  });

  it('keeps /health open without the internal key', async () => {
    await request(app.getHttpServer() as Server)
      .get('/health')
      .expect(200);
  });
});
