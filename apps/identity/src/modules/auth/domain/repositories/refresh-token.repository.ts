import type { RefreshToken } from '../entities/refresh-token.entity';

export abstract class RefreshTokenRepository {
  abstract save(token: RefreshToken): Promise<void>;

  abstract findByTokenHash(tokenHash: string): Promise<RefreshToken | null>;

  abstract consume(tokenHash: string, now: Date): Promise<RefreshToken | null>;

  abstract revokeFamily(familyId: string, now: Date): Promise<void>;
}
