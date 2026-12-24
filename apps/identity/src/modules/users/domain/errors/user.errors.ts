import { DomainError } from '@nerdlog/shared-kernel';

export class InvalidEmailError extends DomainError {
  constructor() {
    super('EMAIL_INVALID', 'The e-mail address is not valid');
  }
}

export class InvalidUsernameError extends DomainError {
  constructor(details: Record<string, unknown>) {
    super('USERNAME_INVALID', 'The username has an invalid format', details);
  }
}

export class ReservedUsernameError extends DomainError {
  constructor() {
    super('USERNAME_RESERVED', 'This username is reserved');
  }
}

export class InvalidPasswordLengthError extends DomainError {
  constructor(min: number, max: number) {
    super(
      'PASSWORD_LENGTH_INVALID',
      `The password must have between ${min} and ${max} characters`,
      {
        min,
        max,
      },
    );
  }
}

export class EmailAlreadyInUseError extends DomainError {
  constructor() {
    super('EMAIL_ALREADY_IN_USE', 'This e-mail is already in use');
  }
}

export class UsernameAlreadyInUseError extends DomainError {
  constructor() {
    super('USERNAME_ALREADY_IN_USE', 'This username is already in use');
  }
}

export class UserNotFoundError extends DomainError {
  constructor() {
    super('USER_NOT_FOUND', 'User not found');
  }
}
