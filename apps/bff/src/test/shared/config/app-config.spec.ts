import { AppConfig } from '../../../shared/config/app-config';

describe('AppConfig', () => {
  it('applies defaults when the environment is empty', () => {
    const config = AppConfig.fromEnv({});

    expect(config.nodeEnv).toBe('development');
    expect(config.port).toBe(3000);
    expect(config.identityServiceUrl).toBe('http://localhost:3001');
    expect(config.downstreamTimeoutMs).toBe(3000);
  });

  it('reads values from the environment', () => {
    const config = AppConfig.fromEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      IDENTITY_SERVICE_URL: 'https://identity.internal.example.com',
      DOWNSTREAM_TIMEOUT_MS: '5000',
    });

    expect(config.nodeEnv).toBe('production');
    expect(config.port).toBe(8080);
    expect(config.identityServiceUrl).toBe('https://identity.internal.example.com');
    expect(config.downstreamTimeoutMs).toBe(5000);
  });

  it('rejects an IDENTITY_SERVICE_URL that is not a URL', () => {
    expect(() => AppConfig.fromEnv({ IDENTITY_SERVICE_URL: 'not-a-url' })).toThrow(
      /IDENTITY_SERVICE_URL/,
    );
  });

  it('rejects an IDENTITY_SERVICE_URL that is not http or https', () => {
    expect(() => AppConfig.fromEnv({ IDENTITY_SERVICE_URL: 'ftp://localhost:3001' })).toThrow(
      /IDENTITY_SERVICE_URL/,
    );
  });

  it('rejects a DOWNSTREAM_TIMEOUT_MS that is too small', () => {
    expect(() => AppConfig.fromEnv({ DOWNSTREAM_TIMEOUT_MS: '50' })).toThrow(
      /DOWNSTREAM_TIMEOUT_MS/,
    );
  });

  it('rejects an invalid PORT', () => {
    expect(() => AppConfig.fromEnv({ PORT: 'abc' })).toThrow(/PORT/);
  });
});
