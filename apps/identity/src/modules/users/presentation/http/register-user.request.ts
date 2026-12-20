import { z } from 'zod';

export const registerUserSchema = z.strictObject({
  email: z.string(),
  username: z.string(),
  password: z.string(),
});

export type RegisterUserRequest = z.infer<typeof registerUserSchema>;
