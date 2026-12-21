import { Entity, generateId } from '@nerdlog/shared-kernel';

export interface IssueRefreshTokenProps {
  userId: string;
  tokenHash: string;
  ttlMs: number;
  familyId?: string;
  now?: Date;
}

export interface RefreshTokenProps {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
}

export class RefreshToken extends Entity {
  private constructor(
    id: string,
    public readonly userId: string,
    public readonly familyId: string,
    public readonly tokenHash: string,
    public readonly expiresAt: Date,
    public readonly createdAt: Date,
    public readonly usedAt: Date | null,
    public readonly revokedAt: Date | null,
  ) {
    super(id);
  }

  static issue(props: IssueRefreshTokenProps): RefreshToken {
    const now = props.now ?? new Date();
    return new RefreshToken(
      generateId(),
      props.userId,
      props.familyId ?? generateId(),
      props.tokenHash,
      new Date(now.getTime() + props.ttlMs),
      now,
      null,
      null,
    );
  }

  static restore(props: RefreshTokenProps): RefreshToken {
    return new RefreshToken(
      props.id,
      props.userId,
      props.familyId,
      props.tokenHash,
      props.expiresAt,
      props.createdAt,
      props.usedAt,
      props.revokedAt,
    );
  }

  isExpired(now: Date): boolean {
    return this.expiresAt.getTime() <= now.getTime();
  }

  isUsed(): boolean {
    return this.usedAt !== null;
  }

  isRevoked(): boolean {
    return this.revokedAt !== null;
  }

  wasSpent(): boolean {
    return this.isUsed() || this.isRevoked();
  }

  isWithinReuseGrace(now: Date, graceMs: number): boolean {
    return (
      this.usedAt !== null &&
      this.revokedAt === null &&
      now.getTime() - this.usedAt.getTime() <= graceMs
    );
  }

  markUsed(now: Date): RefreshToken {
    return new RefreshToken(
      this.id,
      this.userId,
      this.familyId,
      this.tokenHash,
      this.expiresAt,
      this.createdAt,
      now,
      this.revokedAt,
    );
  }

  revoke(now: Date): RefreshToken {
    return new RefreshToken(
      this.id,
      this.userId,
      this.familyId,
      this.tokenHash,
      this.expiresAt,
      this.createdAt,
      this.usedAt,
      this.revokedAt ?? now,
    );
  }
}
