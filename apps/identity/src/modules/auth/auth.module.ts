import { Module } from '@nestjs/common';

import { UsersModule } from '../users/users.module';
import { AccessTokenIssuer } from './application/ports/access-token-issuer';
import { AuthenticationService } from './application/services/authentication.service';
import { JwtAccessTokenIssuer } from './infrastructure/security/jwt-access-token.issuer';
import { InternalAuthController } from './presentation/http/internal-auth.controller';

@Module({
  imports: [UsersModule],
  controllers: [InternalAuthController],
  providers: [
    AuthenticationService,
    { provide: AccessTokenIssuer, useClass: JwtAccessTokenIssuer },
  ],
})
export class AuthModule {}
