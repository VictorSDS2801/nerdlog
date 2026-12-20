import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';

import { AppConfig } from '../../../shared/config/app-config';
import { InternalKeyGuard } from '../../../shared/http/internal-key.guard';

const KEY = 'k'.repeat(40);

function contextWith(headers: Record<string, string | string[] | undefined>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

describe('InternalKeyGuard', () => {
  const guard = new InternalKeyGuard(
    AppConfig.fromEnv({
      MONGODB_URI: 'mongodb://localhost:27018/identity_db',
      INTERNAL_API_KEY: KEY,
      JWT_SECRET: 'j'.repeat(32),
    }),
  );

  it('allows a request carrying the correct key', () => {
    expect(guard.canActivate(contextWith({ 'x-internal-key': KEY }))).toBe(true);
  });

  it('rejects a request without the key', () => {
    expect(() => guard.canActivate(contextWith({}))).toThrow(UnauthorizedException);
  });

  it('rejects a wrong key, even one with the same length', () => {
    expect(() => guard.canActivate(contextWith({ 'x-internal-key': 'x'.repeat(40) }))).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a repeated header', () => {
    expect(() => guard.canActivate(contextWith({ 'x-internal-key': [KEY, KEY] }))).toThrow(
      UnauthorizedException,
    );
  });

  it('answers with a stable error code', () => {
    let error: unknown;
    try {
      guard.canActivate(contextWith({}));
    } catch (caught) {
      error = caught;
    }

    expect((error as UnauthorizedException).getResponse()).toEqual({
      code: 'INVALID_INTERNAL_KEY',
      message: 'Missing or invalid internal API key',
    });
  });
});
