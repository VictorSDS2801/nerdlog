import type { UserDto } from '@nerdlog/contracts';

import type { User } from '../../domain/entities/user.entity';

export type UserResponse = UserDto;

export function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    createdAt: user.createdAt.toISOString(),
  };
}
