import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { PasswordHasher } from '../../../users/application/ports/password-hasher';
import { User } from '../../../users/domain/entities/user.entity';
import { InvalidEmailError } from '../../../users/domain/errors/user.errors';
import { UserRepository } from '../../../users/domain/repositories/user.repository';
import { InvalidCredentialsError } from '../../domain/errors/auth.errors';
import { AccessTokenIssuer } from '../ports/access-token-issuer';

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResult {
  user: User;
  accessToken: string;
  expiresInSeconds: number;
}

@Injectable()
export class AuthenticationService {
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly accessTokens: AccessTokenIssuer,
  ) {}

  async login(input: LoginInput): Promise<LoginResult> {
    const user = await this.findUserByEmail(input.email);

    const hashToCheck = user ? user.passwordHash : await this.getDummyHash();
    const passwordMatches =
      User.isPasswordLengthValid(input.password) &&
      (await this.passwordHasher.verify(hashToCheck, input.password));

    if (!user || !passwordMatches) {
      throw new InvalidCredentialsError();
    }

    const { accessToken, expiresInSeconds } = this.accessTokens.issue(user.id);
    return { user, accessToken, expiresInSeconds };
  }

  private async findUserByEmail(rawEmail: string): Promise<User | null> {
    let email: string;
    try {
      email = User.normalizeEmail(rawEmail);
    } catch (error) {
      if (error instanceof InvalidEmailError) {
        return null;
      }
      throw error;
    }
    return this.users.findByEmail(email);
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.passwordHasher.hash(randomUUID());
    return this.dummyHash;
  }
}
