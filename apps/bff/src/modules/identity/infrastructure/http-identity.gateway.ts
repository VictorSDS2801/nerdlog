import { Injectable } from '@nestjs/common';

import { AppConfig } from '../../../shared/config/app-config';
import { IdentityGateway } from '../application/identity.gateway';

@Injectable()
export class HttpIdentityGateway extends IdentityGateway {
  constructor(private readonly config: AppConfig) {
    super();
  }

  override async isHealthy(): Promise<boolean> {
    try {
      const response = await fetch(new URL('/health', this.config.identityServiceUrl), {
        signal: AbortSignal.timeout(this.config.downstreamTimeoutMs),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
