import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { User } from '../../domain/entities/user.entity';
import { EmailAlreadyInUseError, UsernameAlreadyInUseError } from '../../domain/errors/user.errors';
import { UserRepository } from '../../domain/repositories/user.repository';
import { UserDocument } from './user.schema';

const DUPLICATE_KEY_ERROR_CODE = 11000;

interface DuplicateKeyError {
  code: number;
  keyPattern?: Record<string, unknown>;
}

function isDuplicateKeyError(error: unknown): error is DuplicateKeyError {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === DUPLICATE_KEY_ERROR_CODE
  );
}

function translateWriteError(error: unknown): Error {
  if (isDuplicateKeyError(error) && error.keyPattern) {
    if ('email' in error.keyPattern) {
      return new EmailAlreadyInUseError();
    }
    if ('username' in error.keyPattern) {
      return new UsernameAlreadyInUseError();
    }
  }
  return error instanceof Error ? error : new Error(String(error));
}

function toDomain(document: UserDocument): User {
  return User.restore({
    id: document._id,
    email: document.email,
    username: document.username,
    passwordHash: document.passwordHash,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

function toDocument(user: User): UserDocument {
  return {
    _id: user.id,
    email: user.email,
    username: user.username,
    passwordHash: user.passwordHash,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

@Injectable()
export class MongooseUserRepository extends UserRepository {
  constructor(@InjectModel(UserDocument.name) private readonly model: Model<UserDocument>) {
    super();
  }

  override findById(id: string): Promise<User | null> {
    return this.findBy({ _id: id });
  }

  override findByEmail(email: string): Promise<User | null> {
    return this.findBy({ email });
  }

  override findByUsername(username: string): Promise<User | null> {
    return this.findBy({ username });
  }

  override async save(user: User): Promise<void> {
    const { _id, ...fields } = toDocument(user);
    try {
      await this.model.updateOne({ _id }, { $set: fields }, { upsert: true }).exec();
    } catch (error) {
      throw translateWriteError(error);
    }
  }

  private async findBy(
    filter: { _id: string } | { email: string } | { username: string },
  ): Promise<User | null> {
    const document = await this.model.findOne(filter).lean<UserDocument>().exec();
    return document ? toDomain(document) : null;
  }
}
