import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';

import { ApiExceptionFilter } from '../../../../shared/http/api-exception.filter';
import { InternalKeyGuard } from '../../../../shared/http/internal-key.guard';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe';
import { AuthenticationService } from '../../application/services/authentication.service';
import { SessionService } from '../../application/services/session.service';
import { loginSchema } from './login.request';
import type { LoginRequest } from './login.request';
import { refreshTokenSchema } from './refresh-token.request';
import type { RefreshTokenRequest } from './refresh-token.request';
import { toSessionResponse } from './session.response';
import type { SessionResponse } from './session.response';

@Controller('internal/auth')
@UseGuards(InternalKeyGuard)
@UseFilters(ApiExceptionFilter)
export class InternalAuthController {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly sessions: SessionService,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginRequest,
  ): Promise<SessionResponse> {
    return toSessionResponse(await this.authentication.login(body));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body(new ZodValidationPipe(refreshTokenSchema)) body: RefreshTokenRequest,
  ): Promise<SessionResponse> {
    return toSessionResponse(await this.sessions.refresh(body.refreshToken));
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Body(new ZodValidationPipe(refreshTokenSchema)) body: RefreshTokenRequest,
  ): Promise<void> {
    await this.sessions.end(body.refreshToken);
  }
}
