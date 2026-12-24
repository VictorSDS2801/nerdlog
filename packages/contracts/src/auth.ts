import { z } from 'zod';

import { userSchema } from './users';

export const registerRequestSchema = z.strictObject({
  email: z.string(),
  username: z.string(),
  password: z.string(),
});

export const loginRequestSchema = z.strictObject({
  email: z.string(),
  password: z.string(),
});

export const refreshTokenRequestSchema = z.strictObject({
  refreshToken: z.string().min(1).max(512),
});

export const sessionSchema = z.object({
  accessToken: z.string(),
  tokenType: z.literal('Bearer'),
  expiresIn: z.number(),
  refreshToken: z.string(),
  refreshTokenExpiresAt: z.string(),
  user: userSchema,
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type RefreshTokenRequest = z.infer<typeof refreshTokenRequestSchema>;
export type SessionDto = z.infer<typeof sessionSchema>;
