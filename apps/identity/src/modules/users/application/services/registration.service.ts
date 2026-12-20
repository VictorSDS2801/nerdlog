import { Injectable } from '@nestjs/common';

import { User } from '../../domain/entities/user.entity';
import { EmailAlreadyInUseError, UsernameAlreadyInUseError } from '../../domain/errors/user.errors';
import { UserRepository } from '../../domain/repositories/user.repository';
import { PasswordHasher } from '../ports/password-hasher';

export interface RegisterInput {
  email: string;
  username: string;
  password: string;
}

@Injectable()
export class RegistrationService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(input: RegisterInput): Promise<User> {
    const email = User.normalizeEmail(input.email);
    const username = User.normalizeUsername(input.username);
    User.assertValidPassword(input.password);

    if (await this.users.findByEmail(email)) {
      throw new EmailAlreadyInUseError();
    }
    if (await this.users.findByUsername(username)) {
      throw new UsernameAlreadyInUseError();
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = User.create({ email, username, passwordHash });
    await this.users.save(user);
    return user;
  }
}
