import { DomainError } from '@nerdlog/shared-kernel';

export class InvalidCredentialsError extends DomainError {
  constructor() {
    super('INVALID_CREDENTIALS', 'E-mail or password is incorrect');
  }
}

export class InvalidRefreshTokenError extends DomainError {
  constructor() {
    super('INVALID_REFRESH_TOKEN', 'The refresh token is invalid or has expired');
  }
}
