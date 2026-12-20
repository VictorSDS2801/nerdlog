import * as argon2 from 'argon2';

import { Argon2PasswordHasher } from '../../../../modules/users/infrastructure/security/argon2-password-hasher';

describe('Argon2PasswordHasher', () => {
  const hasher = new Argon2PasswordHasher();

  it('produces an argon2id hash', async () => {
    const hash = await hasher.hash('correct horse battery');

    expect(hash).toMatch(/^\$argon2id\$/);
  });

  it('produces a hash that verifies against the original password only', async () => {
    const hash = await hasher.hash('correct horse battery');

    await expect(argon2.verify(hash, 'correct horse battery')).resolves.toBe(true);
    await expect(argon2.verify(hash, 'wrong password')).resolves.toBe(false);
  });

  it('uses a random salt, so the same password hashes differently', async () => {
    const first = await hasher.hash('correct horse battery');
    const second = await hasher.hash('correct horse battery');

    expect(first).not.toBe(second);
  });

  it('verifies the right password and rejects the wrong one', async () => {
    const hash = await hasher.hash('correct horse battery');

    await expect(hasher.verify(hash, 'correct horse battery')).resolves.toBe(true);
    await expect(hasher.verify(hash, 'wrong password')).resolves.toBe(false);
  });
});
