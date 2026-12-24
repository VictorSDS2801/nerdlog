import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { UsersModule } from '../users/users.module';
import { AccessTokenIssuer } from './application/ports/access-token-issuer';
import { RefreshTokenGenerator } from './application/ports/refresh-token-generator';
import { AuthenticationService } from './application/services/authentication.service';
import { SessionService } from './application/services/session.service';
import { SignUpService } from './application/services/sign-up.service';
import { RefreshTokenRepository } from './domain/repositories/refresh-token.repository';
import { MongooseRefreshTokenRepository } from './infrastructure/persistence/mongoose-refresh-token.repository';
import {
  RefreshTokenDocument,
  RefreshTokenSchema,
} from './infrastructure/persistence/refresh-token.schema';
import { CryptoRefreshTokenGenerator } from './infrastructure/security/crypto-refresh-token.generator';
import { JwtAccessTokenIssuer } from './infrastructure/security/jwt-access-token.issuer';
import { InternalAuthController } from './presentation/http/internal-auth.controller';

@Module({
  imports: [
    UsersModule,
    MongooseModule.forFeature([{ name: RefreshTokenDocument.name, schema: RefreshTokenSchema }]),
  ],
  controllers: [InternalAuthController],
  providers: [
    AuthenticationService,
    SessionService,
    SignUpService,
    { provide: AccessTokenIssuer, useClass: JwtAccessTokenIssuer },
    { provide: RefreshTokenRepository, useClass: MongooseRefreshTokenRepository },
    { provide: RefreshTokenGenerator, useClass: CryptoRefreshTokenGenerator },
  ],
})
export class AuthModule {}
