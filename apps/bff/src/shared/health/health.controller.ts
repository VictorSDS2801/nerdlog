import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';

import { IdentityGateway } from '../../modules/identity/application/identity.gateway';

export interface LivenessResponse {
  status: 'ok';
}

export interface ReadinessResponse {
  status: 'ok' | 'degraded';
  services: { identity: 'up' | 'down' };
}

@Controller('health')
export class HealthController {
  constructor(private readonly identityGateway: IdentityGateway) {}

  @Get()
  live(): LivenessResponse {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready(): Promise<ReadinessResponse> {
    const identityUp = await this.identityGateway.isHealthy();
    const body: ReadinessResponse = {
      status: identityUp ? 'ok' : 'degraded',
      services: { identity: identityUp ? 'up' : 'down' },
    };
    if (!identityUp) {
      throw new ServiceUnavailableException(body);
    }
    return body;
  }
}
