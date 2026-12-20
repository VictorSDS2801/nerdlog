import { Module } from '@nestjs/common';

import { IdentityGateway } from './application/identity.gateway';
import { HttpIdentityGateway } from './infrastructure/http-identity.gateway';

@Module({
  providers: [{ provide: IdentityGateway, useClass: HttpIdentityGateway }],
  exports: [IdentityGateway],
})
export class IdentityModule {}
