import { ServiceUnavailableException } from '@nestjs/common';
import type { Connection } from 'mongoose';

import { HealthController } from '../../../shared/health/health.controller';

function buildConnection(ping: () => Promise<unknown>): Connection {
  return { db: { admin: () => ({ ping }) } } as unknown as Connection;
}

describe('HealthController', () => {
  it('reports the database as up when the ping succeeds', async () => {
    const controller = new HealthController(buildConnection(() => Promise.resolve({ ok: 1 })));

    await expect(controller.check()).resolves.toEqual({
      status: 'ok',
      checks: { database: 'up' },
    });
  });

  it('throws 503 with the database down when the ping fails', async () => {
    const controller = new HealthController(buildConnection(() => Promise.reject(new Error('x'))));

    const error: unknown = await controller.check().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toEqual({
      status: 'error',
      checks: { database: 'down' },
    });
  });

  it('throws 503 when the connection has no database yet', async () => {
    const controller = new HealthController({ db: undefined } as unknown as Connection);

    await expect(controller.check()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
