import { ACCESS_TOKEN_ISSUER } from '@nerdlog/contracts';
import { decode, verify } from 'jsonwebtoken';
import type { JwtPayload } from 'jsonwebtoken';

import { JwtAccessTokenIssuer } from '../../../../modules/auth/infrastructure/security/jwt-access-token.issuer';
import { AppConfig } from '../../../../shared/config/app-config';

const SECRET = 's'.repeat(40);

function buildIssuer(ttlSeconds = '900'): JwtAccessTokenIssuer {
  return new JwtAccessTokenIssuer(
    AppConfig.fromEnv({
      MONGODB_URI: 'mongodb://localhost:27018/identity_db',
      INTERNAL_API_KEY: 'k'.repeat(32),
      JWT_SECRET: SECRET,
      JWT_ACCESS_TTL_SECONDS: ttlSeconds,
    }),
  );
}

describe('JwtAccessTokenIssuer', () => {
  it('issues an HS256 token whose subject is the user id', () => {
    const { accessToken } = buildIssuer().issue('user-123');

    const decoded = decode(accessToken, { complete: true });
    const payload = verify(accessToken, SECRET, { algorithms: ['HS256'] }) as JwtPayload;

    expect(decoded?.header.alg).toBe('HS256');
    expect(payload.sub).toBe('user-123');
    expect(payload.iss).toBe(ACCESS_TOKEN_ISSUER);
  });

  it('carries no personal data besides the subject', () => {
    const { accessToken } = buildIssuer().issue('user-123');

    const payload = verify(accessToken, SECRET) as JwtPayload;

    expect(Object.keys(payload).sort()).toEqual(['exp', 'iat', 'iss', 'sub']);
  });

  it('expires after the configured lifetime and reports it', () => {
    const issued = buildIssuer('120').issue('user-123');

    const payload = verify(issued.accessToken, SECRET) as JwtPayload;

    expect(issued.expiresInSeconds).toBe(120);
    expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBe(120);
  });

  it('is rejected once it has expired', () => {
    const { accessToken } = buildIssuer().issue('user-123');
    const payload = decode(accessToken) as JwtPayload;

    expect(() =>
      verify(accessToken, SECRET, {
        algorithms: ['HS256'],
        clockTimestamp: (payload.iat ?? 0) + 901,
      }),
    ).toThrow('jwt expired');
  });

  it('cannot be verified with another secret', () => {
    const { accessToken } = buildIssuer().issue('user-123');

    expect(() => verify(accessToken, 'x'.repeat(40))).toThrow('invalid signature');
  });
});
