import type { SessionDto } from '@nerdlog/contracts';

import { toUserResponse } from '../../../users/presentation/http/user.response';
import type { Session } from '../../application/services/session.service';

export type SessionResponse = SessionDto;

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
