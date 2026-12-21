import { AppConfig } from '../../../shared/config/app-config';

const MONGODB_URI = 'mongodb://localhost:27018/identity_db?replicaSet=rs0&directConnection=true';
const INTERNAL_API_KEY = 'k'.repeat(32);
const JWT_SECRET = 'j'.repeat(32);
const base = { MONGODB_URI, INTERNAL_API_KEY, JWT_SECRET };

describe('AppConfig', () => {
  it('reads values from the environment', () => {
    const config = AppConfig.fromEnv({
      ...base,
      NODE_ENV: 'production',
      PORT: '4000',
      JWT_ACCESS_TTL_SECONDS: '600',
    });

    expect(config.nodeEnv).toBe('production');
    expect(config.port).toBe(4000);
    expect(config.mongodbUri).toBe(MONGODB_URI);
    expect(config.internalApiKey).toBe(INTERNAL_API_KEY);
    expect(config.jwtSecret).toBe(JWT_SECRET);
    expect(config.jwtAccessTtlSeconds).toBe(600);
  });

  it('applies defaults for NODE_ENV, PORT and JWT_ACCESS_TTL_SECONDS', () => {
    const config = AppConfig.fromEnv(base);

    expect(config.nodeEnv).toBe('development');
    expect(config.port).toBe(3001);
    expect(config.jwtAccessTtlSeconds).toBe(900);
  });

  it('accepts a mongodb+srv connection string', () => {
    const uri = 'mongodb+srv://user:pass@cluster0.example.mongodb.net/identity_db';

    expect(AppConfig.fromEnv({ ...base, MONGODB_URI: uri }).mongodbUri).toBe(uri);
  });

  it('rejects a missing MONGODB_URI', () => {
    expect(() => AppConfig.fromEnv({ INTERNAL_API_KEY, JWT_SECRET })).toThrow(/MONGODB_URI/);
  });

  it('rejects a MONGODB_URI that is not a MongoDB connection string', () => {
    expect(() => AppConfig.fromEnv({ ...base, MONGODB_URI: 'http://localhost:27018' })).toThrow(
      /MONGODB_URI/,
    );
  });

  it('rejects a missing INTERNAL_API_KEY', () => {
    expect(() => AppConfig.fromEnv({ MONGODB_URI, JWT_SECRET })).toThrow(/INTERNAL_API_KEY/);
  });

  it('rejects an INTERNAL_API_KEY shorter than 32 characters', () => {
    expect(() => AppConfig.fromEnv({ ...base, INTERNAL_API_KEY: 'short' })).toThrow(
      /INTERNAL_API_KEY/,
    );
  });

  it('rejects a missing JWT_SECRET', () => {
    expect(() => AppConfig.fromEnv({ MONGODB_URI, INTERNAL_API_KEY })).toThrow(/JWT_SECRET/);
  });

  it('rejects a JWT_SECRET shorter than 32 characters', () => {
    expect(() => AppConfig.fromEnv({ ...base, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });

  it.each(['59', '86401', 'abc'])('rejects JWT_ACCESS_TTL_SECONDS "%s"', (value) => {
    expect(() => AppConfig.fromEnv({ ...base, JWT_ACCESS_TTL_SECONDS: value })).toThrow(
      /JWT_ACCESS_TTL_SECONDS/,
    );
  });

  it('rejects an invalid PORT', () => {
    expect(() => AppConfig.fromEnv({ ...base, PORT: 'abc' })).toThrow(/PORT/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => AppConfig.fromEnv({ ...base, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });

  it('reads and defaults REFRESH_TOKEN_TTL_DAYS', () => {
    expect(AppConfig.fromEnv(base).refreshTokenTtlDays).toBe(30);
    expect(AppConfig.fromEnv({ ...base, REFRESH_TOKEN_TTL_DAYS: '7' }).refreshTokenTtlDays).toBe(7);
  });

  it.each(['0', '91', 'abc'])('rejects REFRESH_TOKEN_TTL_DAYS "%s"', (value) => {
    expect(() => AppConfig.fromEnv({ ...base, REFRESH_TOKEN_TTL_DAYS: value })).toThrow(
      /REFRESH_TOKEN_TTL_DAYS/,
    );
  });
});
