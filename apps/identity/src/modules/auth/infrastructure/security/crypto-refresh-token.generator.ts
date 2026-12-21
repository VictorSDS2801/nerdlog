import { createHash, randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { RefreshTokenGenerator } from '../../application/ports/refresh-token-generator';
import type { GeneratedRefreshToken } from '../../application/ports/refresh-token-generator';

@Injectable()
export class CryptoRefreshTokenGenerator extends RefreshTokenGenerator {
  override generate(): GeneratedRefreshToken {
    const token = randomBytes(32).toString('base64url');
    return { token, tokenHash: this.hash(token) };
  }

  override hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
