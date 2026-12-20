import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import type { Model } from 'mongoose';

import { AppModule } from '../../app.module';
import { RegistrationService } from '../../modules/users/application/services/registration.service';
import { User } from '../../modules/users/domain/entities/user.entity';
import {
  EmailAlreadyInUseError,
  UsernameAlreadyInUseError,
} from '../../modules/users/domain/errors/user.errors';
import { UserRepository } from '../../modules/users/domain/repositories/user.repository';
import { UserDocument } from '../../modules/users/infrastructure/persistence/user.schema';

process.env.MONGODB_URI ??=
  'mongodb://localhost:27018/identity_test_db?replicaSet=rs0&directConnection=true';

function buildUser(overrides: { email?: string; username?: string } = {}): User {
  return User.create({
    email: overrides.email ?? 'victor@example.com',
    username: overrides.username ?? 'victor',
    passwordHash: 'hash',
  });
}

describe('Users persistence (e2e, real MongoDB)', () => {
  let moduleRef: TestingModule;
  let repository: UserRepository;
  let registration: RegistrationService;
  let model: Model<UserDocument>;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    repository = moduleRef.get<UserRepository>(UserRepository, { strict: false });
    registration = moduleRef.get<RegistrationService>(RegistrationService, { strict: false });
    model = moduleRef.get<Model<UserDocument>>(getModelToken(UserDocument.name), {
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

  it('finds a saved user by id, e-mail and username', async () => {
    const user = buildUser();
    await repository.save(user);

    const byId = await repository.findById(user.id);
    const byEmail = await repository.findByEmail('victor@example.com');
    const byUsername = await repository.findByUsername('victor');

    expect(byId?.equals(user)).toBe(true);
    expect(byEmail?.id).toBe(user.id);
    expect(byUsername?.id).toBe(user.id);
    expect(byId?.passwordHash).toBe('hash');
    expect(byId?.createdAt).toEqual(user.createdAt);
  });

  it('returns null when nothing matches', async () => {
    await expect(repository.findById('missing')).resolves.toBeNull();
    await expect(repository.findByEmail('missing@example.com')).resolves.toBeNull();
    await expect(repository.findByUsername('missing')).resolves.toBeNull();
  });

  it('keeps a single document when the same user is saved twice', async () => {
    const user = buildUser();

    await repository.save(user);
    await repository.save(user);

    await expect(model.countDocuments()).resolves.toBe(1);
  });

  it('rejects a different user with an e-mail already in use', async () => {
    await repository.save(buildUser());

    await expect(repository.save(buildUser({ username: 'other' }))).rejects.toBeInstanceOf(
      EmailAlreadyInUseError,
    );
  });

  it('rejects a different user with a username already in use', async () => {
    await repository.save(buildUser());

    await expect(repository.save(buildUser({ email: 'other@example.com' }))).rejects.toBeInstanceOf(
      UsernameAlreadyInUseError,
    );
  });

  it('registers a user end to end with a real argon2 hash', async () => {
    const user = await registration.register({
      email: ' Victor@Example.com ',
      username: 'Victor',
      password: 'correct horse battery',
    });

    const stored = await repository.findByUsername('victor');

    expect(stored?.id).toBe(user.id);
    expect(stored?.email).toBe('victor@example.com');
    expect(stored?.passwordHash).toMatch(/^\$argon2id\$/);
  });
});
