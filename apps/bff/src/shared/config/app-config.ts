import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  IDENTITY_SERVICE_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:3001'),
  DOWNSTREAM_TIMEOUT_MS: z.coerce.number().int().min(100).max(60000).default(3000),
});

export type NodeEnv = z.infer<typeof envSchema>['NODE_ENV'];

export class AppConfig {
  private constructor(
    public readonly nodeEnv: NodeEnv,
    public readonly port: number,
    public readonly identityServiceUrl: string,
    public readonly downstreamTimeoutMs: number,
  ) {}

  static fromEnv(env: NodeJS.ProcessEnv = process.env): AppConfig {
    const parsed = envSchema.safeParse(env);
    if (!parsed.success) {
      throw new Error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`);
    }
    const { NODE_ENV, PORT, IDENTITY_SERVICE_URL, DOWNSTREAM_TIMEOUT_MS } = parsed.data;
    return new AppConfig(NODE_ENV, PORT, IDENTITY_SERVICE_URL, DOWNSTREAM_TIMEOUT_MS);
  }
}
