import { AppConfig } from '../../../shared/config/app-config';

const MONGODB_URI = 'mongodb://localhost:27018/identity_db?replicaSet=rs0&directConnection=true';

describe('AppConfig', () => {
  it('reads values from the environment', () => {
    const config = AppConfig.fromEnv({ NODE_ENV: 'production', PORT: '4000', MONGODB_URI });

    expect(config.nodeEnv).toBe('production');
    expect(config.port).toBe(4000);
    expect(config.mongodbUri).toBe(MONGODB_URI);
  });

  it('applies defaults for NODE_ENV and PORT', () => {
    const config = AppConfig.fromEnv({ MONGODB_URI });

    expect(config.nodeEnv).toBe('development');
    expect(config.port).toBe(3001);
  });

  it('accepts a mongodb+srv connection string', () => {
    const uri = 'mongodb+srv://user:pass@cluster0.example.mongodb.net/identity_db';

    expect(AppConfig.fromEnv({ MONGODB_URI: uri }).mongodbUri).toBe(uri);
  });

  it('rejects a missing MONGODB_URI', () => {
    expect(() => AppConfig.fromEnv({})).toThrow(/MONGODB_URI/);
  });

  it('rejects a MONGODB_URI that is not a MongoDB connection string', () => {
    expect(() => AppConfig.fromEnv({ MONGODB_URI: 'http://localhost:27018' })).toThrow(
      /MONGODB_URI/,
    );
  });

  it('rejects an invalid PORT', () => {
    expect(() => AppConfig.fromEnv({ MONGODB_URI, PORT: 'abc' })).toThrow(/PORT/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => AppConfig.fromEnv({ MONGODB_URI, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });
});
