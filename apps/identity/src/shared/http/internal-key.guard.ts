import { createHash, timingSafeEqual } from 'node:crypto';

import { INTERNAL_KEY_HEADER } from '@nerdlog/contracts';
import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

import { AppConfig } from '../config/app-config';

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

@Injectable()
export class InternalKeyGuard implements CanActivate {
  constructor(private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.headers[INTERNAL_KEY_HEADER];

    if (
      typeof provided !== 'string' ||
      !timingSafeEqual(digest(provided), digest(this.config.internalApiKey))
    ) {
      throw new UnauthorizedException({
        code: 'INVALID_INTERNAL_KEY',
        message: 'Missing or invalid internal API key',
      });
    }
    return true;
  }
}
