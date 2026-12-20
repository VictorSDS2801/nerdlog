import type { User } from '../../domain/entities/user.entity';

export interface UserResponse {
  id: string;
  email: string;
  username: string;
  createdAt: string;
}

export function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    createdAt: user.createdAt.toISOString(),
  };
}
