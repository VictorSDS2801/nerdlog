import { DomainError } from '@nerdlog/shared-kernel';

export class InvalidCredentialsError extends DomainError {
  constructor() {
    super('INVALID_CREDENTIALS', 'E-mail or password is incorrect');
  }
}
