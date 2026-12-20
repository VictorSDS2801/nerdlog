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
import { RegistrationService } from '../../application/services/registration.service';
import { registerUserSchema } from './register-user.request';
import type { RegisterUserRequest } from './register-user.request';
import { toUserResponse } from './user.response';
import type { UserResponse } from './user.response';

@Controller('internal/users')
@UseGuards(InternalKeyGuard)
@UseFilters(ApiExceptionFilter)
export class InternalUsersController {
  constructor(private readonly registration: RegistrationService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body(new ZodValidationPipe(registerUserSchema)) body: RegisterUserRequest,
  ): Promise<UserResponse> {
    const user = await this.registration.register(body);
    return toUserResponse(user);
  }
}
