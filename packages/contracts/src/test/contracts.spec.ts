import {
  ACCESS_TOKEN_ALGORITHM,
  ACCESS_TOKEN_ISSUER,
  INTERNAL_KEY_HEADER,
  USER_ID_HEADER,
  apiErrorBodySchema,
  loginRequestSchema,
  refreshTokenRequestSchema,
  registerRequestSchema,
  sessionSchema,
  userSchema,
} from '../index';

const user = {
  id: 'user-1',
  email: 'victor@example.com',
  username: 'victor',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const session = {
  accessToken: 'access',
  tokenType: 'Bearer',
  expiresIn: 900,
  refreshToken: 'refresh',
  refreshTokenExpiresAt: '2026-02-01T00:00:00.000Z',
  user,
};

describe('constants', () => {
  it('keeps the wire values stable, because clients and services depend on them', () => {
    expect(INTERNAL_KEY_HEADER).toBe('x-internal-key');
    expect(USER_ID_HEADER).toBe('x-user-id');
    expect(ACCESS_TOKEN_ISSUER).toBe('nerdlog-identity');
    expect(ACCESS_TOKEN_ALGORITHM).toBe('HS256');
  });
});

describe('request schemas', () => {
  it('accepts a valid register request', () => {
    const body = { email: 'a@b.com', username: 'victor', password: 'whatever' };

    expect(registerRequestSchema.parse(body)).toEqual(body);
  });

  it('rejects a register request with unknown or missing fields', () => {
    const body = { email: 'a@b.com', username: 'victor', password: 'whatever' };

    expect(registerRequestSchema.safeParse({ ...body, role: 'admin' }).success).toBe(false);
    expect(registerRequestSchema.safeParse({ email: 'a@b.com' }).success).toBe(false);
  });

  it('rejects a login request with unknown fields', () => {
    expect(
      loginRequestSchema.safeParse({ email: 'a@b.com', password: 'x', username: 'v' }).success,
    ).toBe(false);
  });

  it('limits the size of the refresh token', () => {
    expect(refreshTokenRequestSchema.safeParse({ refreshToken: '' }).success).toBe(false);
    expect(refreshTokenRequestSchema.safeParse({ refreshToken: 'a'.repeat(512) }).success).toBe(
      true,
    );
    expect(refreshTokenRequestSchema.safeParse({ refreshToken: 'a'.repeat(513) }).success).toBe(
      false,
    );
  });
});

describe('response schemas', () => {
  it('parses a user and drops fields that are not part of the contract', () => {
    expect(userSchema.parse({ ...user, passwordHash: 'secret' })).toEqual(user);
  });

  it('parses a session and drops unknown fields, including nested ones', () => {
    const parsed = sessionSchema.parse({
      ...session,
      internal: true,
      user: { ...user, passwordHash: 'secret' },
    });

    expect(parsed).toEqual(session);
  });

  it('rejects a session whose token type is not Bearer', () => {
    expect(sessionSchema.safeParse({ ...session, tokenType: 'Basic' }).success).toBe(false);
  });

  it('rejects a session without a user', () => {
    const { user: _user, ...withoutUser } = session;

    expect(sessionSchema.safeParse(withoutUser).success).toBe(false);
  });
});

describe('apiErrorBodySchema', () => {
  it('accepts an error with and without details', () => {
    expect(apiErrorBodySchema.safeParse({ code: 'X', message: 'x' }).success).toBe(true);
    expect(
      apiErrorBodySchema.safeParse({ code: 'X', message: 'x', details: { min: 8 } }).success,
    ).toBe(true);
  });

  it('rejects an error without a code', () => {
    expect(apiErrorBodySchema.safeParse({ message: 'x' }).success).toBe(false);
  });
});
