import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import type { Model } from 'mongoose';

import { AppModule } from '../../app.module';
import { RefreshToken } from '../../modules/auth/domain/entities/refresh-token.entity';
import { RefreshTokenRepository } from '../../modules/auth/domain/repositories/refresh-token.repository';
import { RefreshTokenDocument } from '../../modules/auth/infrastructure/persistence/refresh-token.schema';

function buildToken(overrides: { tokenHash?: string; familyId?: string; now?: Date } = {}) {
  return RefreshToken.issue({
    userId: 'user-1',
    tokenHash: overrides.tokenHash ?? 'hash-1',
    familyId: overrides.familyId,
    ttlMs: 60_000,
    now: overrides.now,
  });
}

describe('Refresh token persistence (e2e, real MongoDB)', () => {
  let moduleRef: TestingModule;
  let repository: RefreshTokenRepository;
  let model: Model<RefreshTokenDocument>;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    repository = moduleRef.get<RefreshTokenRepository>(RefreshTokenRepository, { strict: false });
    model = moduleRef.get<Model<RefreshTokenDocument>>(getModelToken(RefreshTokenDocument.name), {
      strict: false,
    });
    await model.init();
  });

  beforeEach(async () => {
    await model.deleteMany({});
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it('saves a token and finds it by hash', async () => {
    const token = buildToken();
    await repository.save(token);

    const found = await repository.findByTokenHash('hash-1');

    expect(found?.id).toBe(token.id);
    expect(found?.userId).toBe('user-1');
    expect(found?.familyId).toBe(token.familyId);
    expect(found?.expiresAt).toEqual(token.expiresAt);
    expect(found?.usedAt).toBeNull();
    expect(found?.revokedAt).toBeNull();
  });

  it('returns null for an unknown hash', async () => {
    await expect(repository.findByTokenHash('missing')).resolves.toBeNull();
  });

  it('refuses two tokens with the same hash', async () => {
    await repository.save(buildToken());

    await expect(repository.save(buildToken())).rejects.toThrow();
  });

  it('consumes a valid token once', async () => {
    await repository.save(buildToken());
    const now = new Date();

    const first = await repository.consume('hash-1', now);
    const second = await repository.consume('hash-1', now);

    expect(first?.usedAt).toEqual(now);
    expect(second).toBeNull();
  });

  it('lets exactly one of several concurrent consumers win', async () => {
    await repository.save(buildToken());
    const now = new Date();

    const results = await Promise.all(
      Array.from({ length: 8 }, () => repository.consume('hash-1', now)),
    );

    expect(results.filter((result) => result !== null)).toHaveLength(1);
  });

  it('does not consume an expired token', async () => {
    await repository.save(buildToken({ now: new Date(Date.now() - 120_000) }));

    await expect(repository.consume('hash-1', new Date())).resolves.toBeNull();
  });

  it('does not consume a revoked token', async () => {
    const token = buildToken();
    await repository.save(token);
    await repository.revokeFamily(token.familyId, new Date());

    await expect(repository.consume('hash-1', new Date())).resolves.toBeNull();
  });

  it('revokes only the tokens of the given family', async () => {
    const mine = buildToken({ tokenHash: 'hash-a' });
    const sibling = buildToken({ tokenHash: 'hash-b', familyId: mine.familyId });
    const other = buildToken({ tokenHash: 'hash-c' });
    await Promise.all([mine, sibling, other].map((token) => repository.save(token)));

    await repository.revokeFamily(mine.familyId, new Date());

    expect((await repository.findByTokenHash('hash-a'))?.isRevoked()).toBe(true);
    expect((await repository.findByTokenHash('hash-b'))?.isRevoked()).toBe(true);
    expect((await repository.findByTokenHash('hash-c'))?.isRevoked()).toBe(false);
  });

  it('has a TTL index that lets MongoDB clean up expired tokens', async () => {
    const indexes = await model.collection.indexes();

    const ttl = indexes.find((index) => index.name === 'expiresAt_1');
    expect(ttl?.expireAfterSeconds).toBe(0);
  });
});
