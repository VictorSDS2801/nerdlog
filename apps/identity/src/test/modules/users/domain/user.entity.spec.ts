import { User } from '../../../../modules/users/domain/entities/user.entity';
import {
  InvalidEmailError,
  InvalidPasswordLengthError,
  InvalidUsernameError,
  ReservedUsernameError,
} from '../../../../modules/users/domain/errors/user.errors';

function catchError(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('User.create', () => {
  const props = { email: 'victor@example.com', username: 'victor', passwordHash: 'hash' };

  it('creates a user with a UUID id and equal timestamps', () => {
    const user = User.create(props);

    expect(user.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(user.createdAt).toEqual(user.updatedAt);
    expect(user.passwordHash).toBe('hash');
  });

  it('generates a different id for each user', () => {
    expect(User.create(props).id).not.toBe(User.create(props).id);
  });

  it('uses the provided date for both timestamps', () => {
    const now = new Date('2026-01-01T00:00:00Z');

    const user = User.create({ ...props, now });

    expect(user.createdAt).toEqual(now);
    expect(user.updatedAt).toEqual(now);
  });

  it('normalizes e-mail and username', () => {
    const user = User.create({
      ...props,
      email: '  Victor@Example.COM ',
      username: ' Victor_01 ',
    });

    expect(user.email).toBe('victor@example.com');
    expect(user.username).toBe('victor_01');
  });
});

describe('User.restore', () => {
  it('rebuilds a user without altering its values', () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const updatedAt = new Date('2026-02-01T00:00:00Z');

    const user = User.restore({
      id: 'abc',
      email: 'Stored@As-Is.com',
      username: 'stored',
      passwordHash: 'hash',
      createdAt,
      updatedAt,
    });

    expect(user.id).toBe('abc');
    expect(user.email).toBe('Stored@As-Is.com');
    expect(user.username).toBe('stored');
    expect(user.passwordHash).toBe('hash');
    expect(user.createdAt).toEqual(createdAt);
    expect(user.updatedAt).toEqual(updatedAt);
  });
});

describe('User.normalizeEmail', () => {
  it.each(['', 'plain', 'a@b', 'a b@example.com', '@example.com', 'a@@example.com'])(
    'rejects the invalid e-mail "%s"',
    (value) => {
      expect(() => User.normalizeEmail(value)).toThrow(InvalidEmailError);
    },
  );

  it('rejects an e-mail longer than 254 characters', () => {
    expect(() => User.normalizeEmail(`${'a'.repeat(250)}@x.com`)).toThrow(InvalidEmailError);
  });

  it('exposes a stable error code', () => {
    expect(catchError(() => User.normalizeEmail('plain'))).toMatchObject({
      code: 'EMAIL_INVALID',
    });
  });
});

describe('User.normalizeUsername', () => {
  it.each(['with space', 'bad-char', 'ação', 'user.name'])(
    'rejects the username "%s" because of forbidden characters',
    (value) => {
      expect(() => User.normalizeUsername(value)).toThrow(InvalidUsernameError);
    },
  );

  it('rejects usernames shorter than 3 or longer than 20 characters', () => {
    expect(() => User.normalizeUsername('ab')).toThrow(InvalidUsernameError);
    expect(() => User.normalizeUsername('a'.repeat(21))).toThrow(InvalidUsernameError);
  });

  it('accepts usernames of exactly 3 and 20 characters', () => {
    expect(User.normalizeUsername('abc')).toBe('abc');
    expect(User.normalizeUsername('a'.repeat(20))).toBe('a'.repeat(20));
  });

  it.each(['admin', 'ADMIN', 'nerdlog'])('rejects the reserved username "%s"', (value) => {
    expect(() => User.normalizeUsername(value)).toThrow(ReservedUsernameError);
  });

  it('exposes stable error codes', () => {
    expect(catchError(() => User.normalizeUsername('bad-char'))).toMatchObject({
      code: 'USERNAME_INVALID',
    });
    expect(catchError(() => User.normalizeUsername('admin'))).toMatchObject({
      code: 'USERNAME_RESERVED',
    });
  });
});

describe('User.assertValidPassword', () => {
  it('rejects passwords shorter than 8 characters', () => {
    expect(() => User.assertValidPassword('1234567')).toThrow(InvalidPasswordLengthError);
  });

  it('rejects passwords longer than 128 characters', () => {
    expect(() => User.assertValidPassword('a'.repeat(129))).toThrow(InvalidPasswordLengthError);
  });

  it('accepts passwords of exactly 8 and 128 characters', () => {
    expect(() => User.assertValidPassword('a'.repeat(8))).not.toThrow();
    expect(() => User.assertValidPassword('a'.repeat(128))).not.toThrow();
  });

  it('counts characters instead of UTF-16 units', () => {
    expect(() => User.assertValidPassword('😀'.repeat(8))).not.toThrow();
    expect(() => User.assertValidPassword('😀'.repeat(7))).toThrow(InvalidPasswordLengthError);
  });

  it('exposes the limits in the error', () => {
    expect(catchError(() => User.assertValidPassword('short'))).toMatchObject({
      code: 'PASSWORD_LENGTH_INVALID',
      details: { min: 8, max: 128 },
    });
  });
});

describe('User.isPasswordLengthValid', () => {
  it('is true only for passwords between 8 and 128 characters', () => {
    expect(User.isPasswordLengthValid('1234567')).toBe(false);
    expect(User.isPasswordLengthValid('12345678')).toBe(true);
    expect(User.isPasswordLengthValid('a'.repeat(128))).toBe(true);
    expect(User.isPasswordLengthValid('a'.repeat(129))).toBe(false);
  });
});
