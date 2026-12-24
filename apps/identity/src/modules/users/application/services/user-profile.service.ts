import { Injectable } from '@nestjs/common';

import { User } from '../../domain/entities/user.entity';
import { UserNotFoundError } from '../../domain/errors/user.errors';
import { UserRepository } from '../../domain/repositories/user.repository';

@Injectable()
export class UserProfileService {
  constructor(private readonly users: UserRepository) {}

  async getById(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) {
      throw new UserNotFoundError();
    }
    return user;
  }
}
