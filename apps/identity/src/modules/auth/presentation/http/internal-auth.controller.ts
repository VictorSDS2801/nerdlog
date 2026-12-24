import {
  loginRequestSchema,
  refreshTokenRequestSchema,
  registerRequestSchema,
} from '@nerdlog/contracts';
import type { LoginRequest, RefreshTokenRequest, RegisterRequest } from '@nerdlog/contracts';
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
import { SignUpService } from '../../application/services/sign-up.service';
import { toSessionResponse } from './session.response';
import type { SessionResponse } from './session.response';

@Controller('internal/auth')
@UseGuards(InternalKeyGuard)
@UseFilters(ApiExceptionFilter)
export class InternalAuthController {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly sessions: SessionService,
    private readonly signUp: SignUpService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body(new ZodValidationPipe(registerRequestSchema)) body: RegisterRequest,
  ): Promise<SessionResponse> {
    return toSessionResponse(await this.signUp.signUp(body));
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginRequestSchema)) body: LoginRequest,
  ): Promise<SessionResponse> {
    return toSessionResponse(await this.authentication.login(body));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body(new ZodValidationPipe(refreshTokenRequestSchema)) body: RefreshTokenRequest,
  ): Promise<SessionResponse> {
    return toSessionResponse(await this.sessions.refresh(body.refreshToken));
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Body(new ZodValidationPipe(refreshTokenRequestSchema)) body: RefreshTokenRequest,
  ): Promise<void> {
    await this.sessions.end(body.refreshToken);
  }
}
