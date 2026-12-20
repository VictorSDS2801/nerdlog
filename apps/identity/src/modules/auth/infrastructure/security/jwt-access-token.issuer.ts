import { Injectable } from '@nestjs/common';
import { sign } from 'jsonwebtoken';

import { AppConfig } from '../../../../shared/config/app-config';
import { AccessTokenIssuer } from '../../application/ports/access-token-issuer';
import type { IssuedAccessToken } from '../../application/ports/access-token-issuer';

export const ACCESS_TOKEN_ISSUER = 'nerdlog-identity';

@Injectable()
export class JwtAccessTokenIssuer extends AccessTokenIssuer {
  constructor(private readonly config: AppConfig) {
    super();
  }

  override issue(userId: string): IssuedAccessToken {
    const expiresInSeconds = this.config.jwtAccessTtlSeconds;
    const accessToken = sign({}, this.config.jwtSecret, {
      algorithm: 'HS256',
      subject: userId,
      issuer: ACCESS_TOKEN_ISSUER,
      expiresIn: expiresInSeconds,
    });
    return { accessToken, expiresInSeconds };
  }
}
