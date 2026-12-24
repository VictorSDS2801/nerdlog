import type { Server } from 'node:http';

import { userSchema } from '@nerdlog/contracts';
import type { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Model } from 'mongoose';
import request from 'supertest';

import { AppModule } from '../../app.module';
import { UserDocument } from '../../modules/users/infrastructure/persistence/user.schema';
import { TEST_INTERNAL_API_KEY } from '../setup-env';

interface ErrorBody {
  code: string;
  message: string;
}

describe('GET /internal/users/:id (e2e)', () => {
  let app: INestApplication;
  let users: Model<UserDocument>;
  let userId: string;

  const get = (path: string, key: string | null = TEST_INTERNAL_API_KEY) => {
    const req = request(app.getHttpServer() as Server).get(path);
    return key === null ? req : req.set('x-internal-key', key);
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    users = app.get<Model<UserDocument>>(getModelToken(UserDocument.name), { strict: false });
    await users.init();
  });

  beforeEach(async () => {
    await users.deleteMany({});
    const created = await request(app.getHttpServer() as Server)
      .post('/internal/users')
      .set('x-internal-key', TEST_INTERNAL_API_KEY)
      .send({ email: 'victor@example.com', username: 'victor', password: 'correct horse battery' })
      .expect(201);
    userId = (created.body as { id: string }).id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns the user following the contract, without any secret', async () => {
    const response = await get(`/internal/users/${userId}`);
    const body: unknown = response.body;

    expect(response.status).toBe(200);
    const user = userSchema.parse(body);
    expect(user).toEqual(body);
    expect(user.id).toBe(userId);
    expect(user.email).toBe('victor@example.com');
    expect(user.username).toBe('victor');
  });

  it('answers 404 USER_NOT_FOUND for an unknown id', async () => {
    const response = await get('/internal/users/does-not-exist');

    expect(response.status).toBe(404);
    expect((response.body as ErrorBody).code).toBe('USER_NOT_FOUND');
  });

  it('rejects a request without the internal key', async () => {
    const response = await get(`/internal/users/${userId}`, null);

    expect(response.status).toBe(401);
    expect((response.body as ErrorBody).code).toBe('INVALID_INTERNAL_KEY');
  });
});
