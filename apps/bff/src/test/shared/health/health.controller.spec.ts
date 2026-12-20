import { ServiceUnavailableException } from '@nestjs/common';

import { IdentityGateway } from '../../../modules/identity/application/identity.gateway';
import { HealthController } from '../../../shared/health/health.controller';

class FakeIdentityGateway extends IdentityGateway {
  constructor(private readonly healthy: boolean) {
    super();
  }

  override isHealthy(): Promise<boolean> {
    return Promise.resolve(this.healthy);
  }
}

describe('HealthController', () => {
  it('reports liveness without checking any service', () => {
    const controller = new HealthController(new FakeIdentityGateway(false));

    expect(controller.live()).toEqual({ status: 'ok' });
  });

  it('reports readiness when identity is up', async () => {
    const controller = new HealthController(new FakeIdentityGateway(true));

    await expect(controller.ready()).resolves.toEqual({
      status: 'ok',
      services: { identity: 'up' },
    });
  });

  it('throws 503 with identity down when identity is unreachable', async () => {
    const controller = new HealthController(new FakeIdentityGateway(false));

    const error: unknown = await controller.ready().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toEqual({
      status: 'degraded',
      services: { identity: 'down' },
    });
  });
});
