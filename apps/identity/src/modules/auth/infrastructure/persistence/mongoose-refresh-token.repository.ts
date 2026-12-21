import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { RefreshToken } from '../../domain/entities/refresh-token.entity';
import { RefreshTokenRepository } from '../../domain/repositories/refresh-token.repository';
import { RefreshTokenDocument } from './refresh-token.schema';

function toDomain(document: RefreshTokenDocument): RefreshToken {
  return RefreshToken.restore({
    id: document._id,
    userId: document.userId,
    familyId: document.familyId,
    tokenHash: document.tokenHash,
    expiresAt: document.expiresAt,
    createdAt: document.createdAt,
    usedAt: document.usedAt ?? null,
    revokedAt: document.revokedAt ?? null,
  });
}

function toDocument(token: RefreshToken): RefreshTokenDocument {
  return {
    _id: token.id,
    userId: token.userId,
    familyId: token.familyId,
    tokenHash: token.tokenHash,
    expiresAt: token.expiresAt,
    createdAt: token.createdAt,
    usedAt: token.usedAt,
    revokedAt: token.revokedAt,
  };
}

@Injectable()
export class MongooseRefreshTokenRepository extends RefreshTokenRepository {
  constructor(
    @InjectModel(RefreshTokenDocument.name) private readonly model: Model<RefreshTokenDocument>,
  ) {
    super();
  }

  override async save(token: RefreshToken): Promise<void> {
    await this.model.create(toDocument(token));
  }

  override async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    const document = await this.model.findOne({ tokenHash }).lean<RefreshTokenDocument>().exec();
    return document ? toDomain(document) : null;
  }

  override async consume(tokenHash: string, now: Date): Promise<RefreshToken | null> {
    const document = await this.model
      .findOneAndUpdate(
        { tokenHash, usedAt: null, revokedAt: null, expiresAt: { $gt: now } },
        { $set: { usedAt: now } },
        { returnDocument: 'after' },
      )
      .lean<RefreshTokenDocument>()
      .exec();
    return document ? toDomain(document) : null;
  }

  override async revokeFamily(familyId: string, now: Date): Promise<void> {
    await this.model.updateMany({ familyId, revokedAt: null }, { $set: { revokedAt: now } }).exec();
  }
}
