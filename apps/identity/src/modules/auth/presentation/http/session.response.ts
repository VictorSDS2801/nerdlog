import { toUserResponse } from '../../../users/presentation/http/user.response';
import type { UserResponse } from '../../../users/presentation/http/user.response';
import type { Session } from '../../application/services/session.service';

export interface SessionResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: UserResponse;
}

export function toSessionResponse(session: Session): SessionResponse {
  return {
    accessToken: session.accessToken,
    tokenType: 'Bearer',
    expiresIn: session.accessTokenExpiresInSeconds,
    refreshToken: session.refreshToken,
    refreshTokenExpiresAt: session.refreshTokenExpiresAt.toISOString(),
    user: toUserResponse(session.user),
  };
}
