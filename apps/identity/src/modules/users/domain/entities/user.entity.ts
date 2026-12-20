import { Entity, generateId } from '@nerdlog/shared-kernel';

import {
  InvalidEmailError,
  InvalidPasswordLengthError,
  InvalidUsernameError,
  ReservedUsernameError,
} from '../errors/user.errors';

export interface CreateUserProps {
  email: string;
  username: string;
  passwordHash: string;
  now?: Date;
}

export interface UserProps {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-z0-9_]+$/;
const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  'admin',
  'administrator',
  'api',
  'bff',
  'help',
  'login',
  'logout',
  'nerdlog',
  'null',
  'register',
  'root',
  'settings',
  'signup',
  'support',
  'system',
  'undefined',
  'user',
  'users',
]);

export class User extends Entity {
  static readonly EMAIL_MAX_LENGTH = 254;
  static readonly USERNAME_MIN_LENGTH = 3;
  static readonly USERNAME_MAX_LENGTH = 20;
  static readonly PASSWORD_MIN_LENGTH = 8;
  static readonly PASSWORD_MAX_LENGTH = 128;

  private constructor(
    id: string,
    public readonly email: string,
    public readonly username: string,
    public readonly passwordHash: string,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {
    super(id);
  }

  static create(props: CreateUserProps): User {
    const now = props.now ?? new Date();
    return new User(
      generateId(),
      User.normalizeEmail(props.email),
      User.normalizeUsername(props.username),
      props.passwordHash,
      now,
      now,
    );
  }

  static restore(props: UserProps): User {
    return new User(
      props.id,
      props.email,
      props.username,
      props.passwordHash,
      props.createdAt,
      props.updatedAt,
    );
  }

  static normalizeEmail(raw: string): string {
    const email = raw.trim().toLowerCase();
    if (email.length > User.EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
      throw new InvalidEmailError();
    }
    return email;
  }

  static normalizeUsername(raw: string): string {
    const username = raw.trim().toLowerCase();
    if (
      username.length < User.USERNAME_MIN_LENGTH ||
      username.length > User.USERNAME_MAX_LENGTH ||
      !USERNAME_PATTERN.test(username)
    ) {
      throw new InvalidUsernameError({
        min: User.USERNAME_MIN_LENGTH,
        max: User.USERNAME_MAX_LENGTH,
        allowed: 'a-z, 0-9 and _',
      });
    }
    if (RESERVED_USERNAMES.has(username)) {
      throw new ReservedUsernameError();
    }
    return username;
  }

  static isPasswordLengthValid(plain: string): boolean {
    const length = [...plain].length;
    return length >= User.PASSWORD_MIN_LENGTH && length <= User.PASSWORD_MAX_LENGTH;
  }

  static assertValidPassword(plain: string): void {
    if (!User.isPasswordLengthValid(plain)) {
      throw new InvalidPasswordLengthError(User.PASSWORD_MIN_LENGTH, User.PASSWORD_MAX_LENGTH);
    }
  }
}
