import { DomainError } from '@nerdlog/shared-kernel';
import {
  BadRequestException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';

import {
  EmailAlreadyInUseError,
  InvalidEmailError,
  InvalidPasswordLengthError,
} from '../../../modules/users/domain/errors/user.errors';
import { ApiExceptionFilter } from '../../../shared/http/api-exception.filter';

class FakeResponse {
  statusCode?: number;
  body?: unknown;

  status(code: number): this {
    this.statusCode = code;
    return this;
  }

  json(body: unknown): this {
    this.body = body;
    return this;
  }
}

class UnmappedError extends DomainError {
  constructor() {
    super('SOMETHING_NEW', 'Something new happened');
  }
}

function run(exception: unknown): FakeResponse {
  const response = new FakeResponse();
  const host = {
    switchToHttp: () => ({ getResponse: () => response }),
  } as unknown as ArgumentsHost;
  new ApiExceptionFilter().catch(exception, host);
  return response;
}

describe('ApiExceptionFilter', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('maps "already in use" domain errors to 409', () => {
    const response = run(new EmailAlreadyInUseError());

    expect(response.statusCode).toBe(409);
    expect(response.body).toEqual({
      code: 'EMAIL_ALREADY_IN_USE',
      message: 'This e-mail is already in use',
    });
  });

  it('maps validation domain errors to 400', () => {
    const response = run(new InvalidEmailError());

    expect(response.statusCode).toBe(400);
    expect((response.body as { code: string }).code).toBe('EMAIL_INVALID');
  });

  it('includes the details of the domain error', () => {
    const response = run(new InvalidPasswordLengthError(8, 128));

    expect(response.statusCode).toBe(400);
    expect(response.body).toEqual({
      code: 'PASSWORD_LENGTH_INVALID',
      message: 'The password must have between 8 and 128 characters',
      details: { min: 8, max: 128 },
    });
  });

  it('falls back to 400 for domain error codes missing from the table', () => {
    expect(run(new UnmappedError()).statusCode).toBe(400);
  });

  it('keeps the code of an HttpException that already follows the contract', () => {
    const response = run(
      new UnauthorizedException({ code: 'INVALID_INTERNAL_KEY', message: 'Nope' }),
    );

    expect(response.statusCode).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_INTERNAL_KEY', message: 'Nope' });
  });

  it('keeps the details of an HttpException that already follows the contract', () => {
    const response = run(
      new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'Request validation failed',
        details: { issues: [] },
      }),
    );

    expect(response.statusCode).toBe(400);
    expect(response.body).toEqual({
      code: 'VALIDATION_FAILED',
      message: 'Request validation failed',
      details: { issues: [] },
    });
  });

  it('gives a generic code to an HttpException without one', () => {
    const response = run(new NotFoundException());

    expect(response.statusCode).toBe(404);
    expect((response.body as { code: string }).code).toBe('NOT_FOUND');
  });

  it('hides the details of unexpected errors behind a 500', () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    const response = run(new Error('database password is hunter2'));

    expect(response.statusCode).toBe(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  });
});
