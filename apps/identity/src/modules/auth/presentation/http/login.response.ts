import type { UserResponse } from '../../../users/presentation/http/user.response';

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: UserResponse;
}
