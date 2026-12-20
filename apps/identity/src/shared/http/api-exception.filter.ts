import { DomainError } from '@nerdlog/shared-kernel';
import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';

import { DOMAIN_ERROR_STATUSES } from './domain-error-statuses';

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

const GENERIC_CODES: Readonly<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.METHOD_NOT_ALLOWED]: 'METHOD_NOT_ALLOWED',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'PAYLOAD_TOO_LARGE',
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: 'UNSUPPORTED_MEDIA_TYPE',
};

function buildBody(code: string, message: string, details?: Record<string, unknown>): ApiErrorBody {
  return details === undefined ? { code, message } : { code, message, details };
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return typeof candidate.code === 'string' && typeof candidate.message === 'string';
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, body } = this.toApiError(exception);
    response.status(status).json(body);
  }

  private toApiError(exception: unknown): { status: number; body: ApiErrorBody } {
    if (exception instanceof DomainError) {
      return {
        status: DOMAIN_ERROR_STATUSES[exception.code] ?? HttpStatus.BAD_REQUEST,
        body: buildBody(exception.code, exception.message, exception.details),
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      if (isApiErrorBody(payload)) {
        return { status, body: buildBody(payload.code, payload.message, payload.details) };
      }
      return {
        status,
        body: buildBody(GENERIC_CODES[status] ?? 'HTTP_ERROR', exception.message),
      };
    }

    this.logger.error(
      exception instanceof Error ? (exception.stack ?? exception.message) : exception,
    );
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: buildBody('INTERNAL_ERROR', 'Internal server error'),
    };
  }
}
