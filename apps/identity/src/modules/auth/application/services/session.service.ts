import { Injectable } from '@nestjs/common';

import { AppConfig } from '../../../../shared/config/app-config';
import type { User } from '../../../users/domain/entities/user.entity';
import { UserRepository } from '../../../users/domain/repositories/user.repository';
import { RefreshToken } from '../../domain/entities/refresh-token.entity';
import { InvalidRefreshTokenError } from '../../domain/errors/auth.errors';
import { RefreshTokenRepository } from '../../domain/repositories/refresh-token.repository';
import { AccessTokenIssuer } from '../ports/access-token-issuer';
import { RefreshTokenGenerator } from '../ports/refresh-token-generator';

const DAY_MS = 24 * 60 * 60 * 1000;

export const REFRESH_REUSE_GRACE_MS = 10_000;

export interface Session {
  user: User;
  accessToken: string;
  accessTokenExpiresInSeconds: number;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

@Injectable()
export class SessionService {
  constructor(
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly tokenGenerator: RefreshTokenGenerator,
    private readonly accessTokens: AccessTokenIssuer,
    private readonly config: AppConfig,
  ) {}

  start(user: User): Promise<Session> {
    return this.issueSession(user);
  }

  async refresh(rawRefreshToken: string): Promise<Session> {
    const tokenHash = this.tokenGenerator.hash(rawRefreshToken);
    const now = new Date();

    const consumed = await this.refreshTokens.consume(tokenHash, now);
    if (!consumed) {
      await this.handleRejectedToken(tokenHash, now);
      throw new InvalidRefreshTokenError();
    }

    const user = await this.users.findById(consumed.userId);
    if (!user) {
      await this.refreshTokens.revokeFamily(consumed.familyId, now);
      throw new InvalidRefreshTokenError();
    }

    return this.issueSession(user, consumed.familyId);
  }

  async end(rawRefreshToken: string): Promise<void> {
    const tokenHash = this.tokenGenerator.hash(rawRefreshToken);
    const existing = await this.refreshTokens.findByTokenHash(tokenHash);
    if (existing) {
      await this.refreshTokens.revokeFamily(existing.familyId, new Date());
    }
  }

  private async handleRejectedToken(tokenHash: string, now: Date): Promise<void> {
    const existing = await this.refreshTokens.findByTokenHash(tokenHash);
    if (existing?.wasSpent() && !existing.isWithinReuseGrace(now, REFRESH_REUSE_GRACE_MS)) {
      await this.refreshTokens.revokeFamily(existing.familyId, now);
    }
  }

  private async issueSession(user: User, familyId?: string): Promise<Session> {
    const { token, tokenHash } = this.tokenGenerator.generate();
    const refreshToken = RefreshToken.issue({
      userId: user.id,
      tokenHash,
      familyId,
      ttlMs: this.config.refreshTokenTtlDays * DAY_MS,
    });
    await this.refreshTokens.save(refreshToken);

    const access = this.accessTokens.issue(user.id);
    return {
      user,
      accessToken: access.accessToken,
      accessTokenExpiresInSeconds: access.expiresInSeconds,
      refreshToken: token,
      refreshTokenExpiresAt: refreshToken.expiresAt,
    };
  }
}
