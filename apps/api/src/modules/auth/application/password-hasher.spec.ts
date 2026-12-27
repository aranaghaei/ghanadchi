import { randomBytes, scryptSync } from 'node:crypto';
import { hashPassword, needsPasswordRehash, verifyPassword, verifyPasswordOrDummy } from './password-hasher.js';

describe('password hasher', () => {
  it('hashes with Argon2id and verifies the original password while rejecting a different one', async () => {
    const encoded = await hashPassword('correct horse battery staple 1!');

    expect(encoded.startsWith('argon2id$v=19$m=19456,t=3,p=1$')).toBe(true);
    await expect(verifyPassword('correct horse battery staple 1!', encoded)).resolves.toBe(true);
    await expect(verifyPassword('incorrect password 123!', encoded)).resolves.toBe(false);
    expect(needsPasswordRehash(encoded)).toBe(false);
  }, 20_000);

  it('verifies legacy scrypt hashes and flags them for rehashing to Argon2id', async () => {
    const salt = randomBytes(16);
    const derived = scryptSync('legacy password 1!', salt, 64, { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
    const legacy = `scrypt$16384$8$1$${salt.toString('base64url')}$${derived.toString('base64url')}`;

    await expect(verifyPassword('legacy password 1!', legacy)).resolves.toBe(true);
    await expect(verifyPassword('wrong password 1!', legacy)).resolves.toBe(false);
    expect(needsPasswordRehash(legacy)).toBe(true);
  });

  it('rejects malformed and missing hashes without throwing', async () => {
    await expect(verifyPassword('any password 123', 'not-a-hash')).resolves.toBe(false);
    await expect(verifyPassword('any password 123', null)).resolves.toBe(false);
    await expect(verifyPassword('any password 123', 'argon2id$v=19$m=99999999,t=3,p=1$c2FsdHNhbHRzYWx0c2FsdA$dGFnZ3RhZ3RhZ3RhZ3RhZ3RhZ3RhZ3RhZ3RhZ3Q')).resolves.toBe(false);
    await expect(verifyPasswordOrDummy('any password 123', null)).resolves.toBe(false);
  });
});
