import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  MONGODB_URI: z
    .string()
    .regex(
      /^mongodb(\+srv)?:\/\/.+/,
      'must be a MongoDB connection string (mongodb:// or mongodb+srv://)',
    ),
});

export type NodeEnv = z.infer<typeof envSchema>['NODE_ENV'];

export class AppConfig {
  private constructor(
    public readonly nodeEnv: NodeEnv,
    public readonly port: number,
    public readonly mongodbUri: string,
  ) {}

  static fromEnv(env: NodeJS.ProcessEnv = process.env): AppConfig {
    const parsed = envSchema.safeParse(env);
    if (!parsed.success) {
      throw new Error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`);
    }
    const { NODE_ENV, PORT, MONGODB_URI } = parsed.data;
    return new AppConfig(NODE_ENV, PORT, MONGODB_URI);
  }
}
