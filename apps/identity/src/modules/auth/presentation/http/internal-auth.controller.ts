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
import { toUserResponse } from '../../../users/presentation/http/user.response';
import { AuthenticationService } from '../../application/services/authentication.service';
import { loginSchema } from './login.request';
import type { LoginRequest } from './login.request';
import type { LoginResponse } from './login.response';

@Controller('internal/auth')
@UseGuards(InternalKeyGuard)
@UseFilters(ApiExceptionFilter)
export class InternalAuthController {
  constructor(private readonly authentication: AuthenticationService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginRequest,
  ): Promise<LoginResponse> {
    const result = await this.authentication.login(body);
    return {
      accessToken: result.accessToken,
      tokenType: 'Bearer',
      expiresIn: result.expiresInSeconds,
      user: toUserResponse(result.user),
    };
  }
}
