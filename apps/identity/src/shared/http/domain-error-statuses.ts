import { HttpStatus } from '@nestjs/common';

export const DOMAIN_ERROR_STATUSES: Readonly<Record<string, number>> = {
  EMAIL_INVALID: HttpStatus.BAD_REQUEST,
  USERNAME_INVALID: HttpStatus.BAD_REQUEST,
  USERNAME_RESERVED: HttpStatus.BAD_REQUEST,
  PASSWORD_LENGTH_INVALID: HttpStatus.BAD_REQUEST,
  EMAIL_ALREADY_IN_USE: HttpStatus.CONFLICT,
  USERNAME_ALREADY_IN_USE: HttpStatus.CONFLICT,
};
