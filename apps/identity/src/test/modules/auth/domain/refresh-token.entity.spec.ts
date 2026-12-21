import { RefreshToken } from '../../../../modules/auth/domain/entities/refresh-token.entity';

const DAY_MS = 86_400_000;
const NOW = new Date('2026-01-01T00:00:00Z');
const props = { userId: 'user-1', tokenHash: 'hash-1', ttlMs: 30 * DAY_MS, now: NOW };

describe('RefreshToken.issue', () => {
  it('creates an unused and unrevoked token that expires after the ttl', () => {
    const token = RefreshToken.issue(props);

    expect(token.userId).toBe('user-1');
    expect(token.tokenHash).toBe('hash-1');
    expect(token.createdAt).toEqual(NOW);
    expect(token.expiresAt).toEqual(new Date(NOW.getTime() + 30 * DAY_MS));
    expect(token.isUsed()).toBe(false);
    expect(token.isRevoked()).toBe(false);
    expect(token.wasSpent()).toBe(false);
  });

  it('starts a new family unless one is given', () => {
    const first = RefreshToken.issue(props);
    const second = RefreshToken.issue(props);
    const continued = RefreshToken.issue({ ...props, familyId: first.familyId });

    expect(second.familyId).not.toBe(first.familyId);
    expect(continued.familyId).toBe(first.familyId);
  });
});

describe('RefreshToken.isExpired', () => {
  it('is false before the expiry instant and true from then on', () => {
    const token = RefreshToken.issue(props);

    expect(token.isExpired(new Date(NOW.getTime() + 30 * DAY_MS - 1))).toBe(false);
    expect(token.isExpired(new Date(NOW.getTime() + 30 * DAY_MS))).toBe(true);
  });
});

describe('RefreshToken.markUsed and revoke', () => {
  it('markUsed returns a spent copy and leaves the original untouched', () => {
    const token = RefreshToken.issue(props);
    const usedAt = new Date(NOW.getTime() + 1000);

    const used = token.markUsed(usedAt);

    expect(used.usedAt).toEqual(usedAt);
    expect(used.wasSpent()).toBe(true);
    expect(used.id).toBe(token.id);
    expect(token.isUsed()).toBe(false);
  });

  it('revoke returns a spent copy and keeps an earlier revocation date', () => {
    const token = RefreshToken.issue(props);
    const firstRevocation = new Date(NOW.getTime() + 1000);
    const secondRevocation = new Date(NOW.getTime() + 2000);

    const revoked = token.revoke(firstRevocation).revoke(secondRevocation);

    expect(revoked.isRevoked()).toBe(true);
    expect(revoked.revokedAt).toEqual(firstRevocation);
    expect(token.isRevoked()).toBe(false);
  });
});

describe('RefreshToken.isWithinReuseGrace', () => {
  const graceMs = 10_000;
  const usedAt = new Date(NOW.getTime() + 60_000);
  const used = RefreshToken.issue(props).markUsed(usedAt);

  it('is false for a token that was never used', () => {
    expect(RefreshToken.issue(props).isWithinReuseGrace(usedAt, graceMs)).toBe(false);
  });

  it('is true up to the end of the window and false after it', () => {
    expect(used.isWithinReuseGrace(new Date(usedAt.getTime() + graceMs), graceMs)).toBe(true);
    expect(used.isWithinReuseGrace(new Date(usedAt.getTime() + graceMs + 1), graceMs)).toBe(false);
  });

  it('is false once the token was revoked', () => {
    const revoked = used.revoke(new Date(usedAt.getTime() + 1000));

    expect(revoked.isWithinReuseGrace(new Date(usedAt.getTime() + 2000), graceMs)).toBe(false);
  });
});
