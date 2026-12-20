import type { Server } from 'node:http';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../../app.module';
import { IdentityGateway } from '../../modules/identity/application/identity.gateway';

describe('Health endpoints (e2e)', () => {
  let app: INestApplication;
  let identityHealthy = true;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(IdentityGateway)
      .useValue({ isHealthy: () => Promise.resolve(identityHealthy) })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    identityHealthy = true;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health returns 200 (liveness)', async () => {
    await request(app.getHttpServer() as Server)
      .get('/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('GET /health/ready returns 200 when identity is up', async () => {
    await request(app.getHttpServer() as Server)
      .get('/health/ready')
      .expect(200)
      .expect({ status: 'ok', services: { identity: 'up' } });
  });

  it('GET /health/ready returns 503 when identity is down', async () => {
    identityHealthy = false;

    await request(app.getHttpServer() as Server)
      .get('/health/ready')
      .expect(503)
      .expect({ status: 'degraded', services: { identity: 'down' } });
  });
});
