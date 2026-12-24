import { registerRequestSchema } from '@nerdlog/contracts';
import type { RegisterRequest } from '@nerdlog/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';

import { ApiExceptionFilter } from '../../../../shared/http/api-exception.filter';
import { InternalKeyGuard } from '../../../../shared/http/internal-key.guard';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe';
import { RegistrationService } from '../../application/services/registration.service';
import { UserProfileService } from '../../application/services/user-profile.service';
import { toUserResponse } from './user.response';
import type { UserResponse } from './user.response';

@Controller('internal/users')
@UseGuards(InternalKeyGuard)
@UseFilters(ApiExceptionFilter)
export class InternalUsersController {
  constructor(
    private readonly registration: RegistrationService,
    private readonly profiles: UserProfileService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body(new ZodValidationPipe(registerRequestSchema)) body: RegisterRequest,
  ): Promise<UserResponse> {
    const user = await this.registration.register(body);
    return toUserResponse(user);
  }

  @Get(':id')
  async getById(@Param('id') id: string): Promise<UserResponse> {
    return toUserResponse(await this.profiles.getById(id));
  }
}
