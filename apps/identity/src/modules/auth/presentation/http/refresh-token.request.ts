import { z } from 'zod';

export const refreshTokenSchema = z.strictObject({
  refreshToken: z.string().min(1).max(512),
});

export type RefreshTokenRequest = z.infer<typeof refreshTokenSchema>;
