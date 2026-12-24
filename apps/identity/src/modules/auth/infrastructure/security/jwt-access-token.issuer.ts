import { ACCESS_TOKEN_ALGORITHM, ACCESS_TOKEN_ISSUER } from '@nerdlog/contracts';
import { Injectable } from '@nestjs/common';
import { sign } from 'jsonwebtoken';

import { AppConfig } from '../../../../shared/config/app-config';
import { AccessTokenIssuer } from '../../application/ports/access-token-issuer';
import type { IssuedAccessToken } from '../../application/ports/access-token-issuer';

@Injectable()
export class JwtAccessTokenIssuer extends AccessTokenIssuer {
  constructor(private readonly config: AppConfig) {
    super();
  }

  override issue(userId: string): IssuedAccessToken {
    const expiresInSeconds = this.config.jwtAccessTtlSeconds;
    const accessToken = sign({}, this.config.jwtSecret, {
      algorithm: ACCESS_TOKEN_ALGORITHM,
      subject: userId,
      issuer: ACCESS_TOKEN_ISSUER,
      expiresIn: expiresInSeconds,
    });
    return { accessToken, expiresInSeconds };
  }
}
