import { AppConfig } from '../../../shared/config/app-config';

const MONGODB_URI = 'mongodb://localhost:27018/identity_db?replicaSet=rs0&directConnection=true';
const INTERNAL_API_KEY = 'k'.repeat(32);
const base = { MONGODB_URI, INTERNAL_API_KEY };

describe('AppConfig', () => {
  it('reads values from the environment', () => {
    const config = AppConfig.fromEnv({ ...base, NODE_ENV: 'production', PORT: '4000' });

    expect(config.nodeEnv).toBe('production');
    expect(config.port).toBe(4000);
    expect(config.mongodbUri).toBe(MONGODB_URI);
    expect(config.internalApiKey).toBe(INTERNAL_API_KEY);
  });

  it('applies defaults for NODE_ENV and PORT', () => {
    const config = AppConfig.fromEnv(base);

    expect(config.nodeEnv).toBe('development');
    expect(config.port).toBe(3001);
  });

  it('accepts a mongodb+srv connection string', () => {
    const uri = 'mongodb+srv://user:pass@cluster0.example.mongodb.net/identity_db';

    expect(AppConfig.fromEnv({ ...base, MONGODB_URI: uri }).mongodbUri).toBe(uri);
  });

  it('rejects a missing MONGODB_URI', () => {
    expect(() => AppConfig.fromEnv({ INTERNAL_API_KEY })).toThrow(/MONGODB_URI/);
  });

  it('rejects a MONGODB_URI that is not a MongoDB connection string', () => {
    expect(() => AppConfig.fromEnv({ ...base, MONGODB_URI: 'http://localhost:27018' })).toThrow(
      /MONGODB_URI/,
    );
  });

  it('rejects a missing INTERNAL_API_KEY', () => {
    expect(() => AppConfig.fromEnv({ MONGODB_URI })).toThrow(/INTERNAL_API_KEY/);
  });

  it('rejects an INTERNAL_API_KEY shorter than 32 characters', () => {
    expect(() => AppConfig.fromEnv({ ...base, INTERNAL_API_KEY: 'short' })).toThrow(
      /INTERNAL_API_KEY/,
    );
  });

  it('rejects an invalid PORT', () => {
    expect(() => AppConfig.fromEnv({ ...base, PORT: 'abc' })).toThrow(/PORT/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => AppConfig.fromEnv({ ...base, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });
});
