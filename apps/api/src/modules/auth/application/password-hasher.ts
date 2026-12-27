import {
  argon2 as argon2Callback,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';

const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_COST = 16_384;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const SCRYPT_MAX_MEMORY = 64 * 1024 * 1024;

export const ARGON2_MEMORY_KIB = 19_456;
export const ARGON2_PASSES = 3;
export const ARGON2_PARALLELISM = 1;
export const ARGON2_TAG_LENGTH = 32;

interface Argon2Params {
  memory: number;
  passes: number;
  parallelism: number;
}

function deriveScrypt(password: string, salt: Buffer, cost = SCRYPT_COST): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(
      password,
      salt,
      SCRYPT_KEY_LENGTH,
      { N: cost, r: SCRYPT_BLOCK_SIZE, p: SCRYPT_PARALLELIZATION, maxmem: SCRYPT_MAX_MEMORY },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolve(derivedKey);
      },
    );
  });
}

function deriveArgon2id(password: string, salt: Buffer, params: Argon2Params): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    argon2Callback(
      'argon2id',
      {
        message: password,
        nonce: salt,
        parallelism: params.parallelism,
        memory: params.memory,
        passes: params.passes,
        tagLength: ARGON2_TAG_LENGTH,
      },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolve(Buffer.from(derivedKey));
      },
    );
  });
}

function parseArgon2Hash(encodedHash: string): { salt: Buffer; tag: Buffer; params: Argon2Params } | null {
  const parts = encodedHash.split('$');
  if (parts.length !== 5) return null;
  const [algorithm, version, paramPart, saltPart, tagPart] = parts;
  if (algorithm !== 'argon2id' || version !== 'v=19') return null;

  const paramMatch = /^m=([0-9]{4,6}),t=([0-9]{1,2}),p=([0-9]{1,2})$/.exec(paramPart);
  if (!paramMatch) return null;
  const memory = Number(paramMatch[1]);
  const passes = Number(paramMatch[2]);
  const parallelism = Number(paramMatch[3]);
  // Bound parameters to prevent memory-amplification DoS via stored hash tampering.
  if (memory < 8_192 || memory > 65_536 || passes < 1 || passes > 10 || parallelism < 1 || parallelism > 4) {
    return null;
  }
  if (!/^[A-Za-z0-9_-]{20,24}$/.test(saltPart) || !/^[A-Za-z0-9_-]{43}$/.test(tagPart)) {
    return null;
  }
  const salt = Buffer.from(saltPart, 'base64url');
  const tag = Buffer.from(tagPart, 'base64url');
  if (salt.length < 16 || tag.length !== ARGON2_TAG_LENGTH) return null;
  return { salt, tag, params: { memory, passes, parallelism } };
}

/** Constant-format Argon2id hash used to equalize timing for unknown accounts. */
const DUMMY_ARGON2_HASH =
  'argon2id$v=19$m=19456,t=3,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

/** Password hashes use PHC-format Argon2id and remain self-describing for upgrades. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await deriveArgon2id(password, salt, {
    memory: ARGON2_MEMORY_KIB,
    passes: ARGON2_PASSES,
    parallelism: ARGON2_PARALLELISM,
  });

  return `argon2id$v=19$m=${ARGON2_MEMORY_KIB},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

export async function verifyPassword(
  password: string,
  encodedHash: string | null | undefined,
): Promise<boolean> {
  if (typeof password !== 'string' || password.length === 0 || password.length > 256) {
    password = 'invalid-password-input';
  }

  if (typeof encodedHash === 'string' && encodedHash.startsWith('argon2id$')) {
    const parsed = parseArgon2Hash(encodedHash);
    if (!parsed) {
      await deriveArgon2id(password, Buffer.alloc(16, 7), {
        memory: ARGON2_MEMORY_KIB,
        passes: ARGON2_PASSES,
        parallelism: ARGON2_PARALLELISM,
      });
      return false;
    }
    const derived = await deriveArgon2id(password, parsed.salt, parsed.params);
    return derived.length === parsed.tag.length && timingSafeEqual(derived, parsed.tag);
  }

  const parts = encodedHash?.split('$') ?? [];
  const validFormat =
    parts.length === 6 &&
    parts[0] === 'scrypt' &&
    parts[1] === String(SCRYPT_COST) &&
    parts[2] === String(SCRYPT_BLOCK_SIZE) &&
    parts[3] === String(SCRYPT_PARALLELIZATION);

  const salt = validFormat ? Buffer.from(parts[4], 'base64url') : Buffer.alloc(16, 7);
  const expected = validFormat ? Buffer.from(parts[5], 'base64url') : Buffer.alloc(SCRYPT_KEY_LENGTH, 9);
  const derived = await deriveScrypt(password, salt);

  return validFormat && expected.length === SCRYPT_KEY_LENGTH && timingSafeEqual(derived, expected);
}

export function needsPasswordRehash(encodedHash: string | null | undefined): boolean {
  if (typeof encodedHash !== 'string') return true;
  if (encodedHash.startsWith('scrypt$')) return true;
  const parsed = parseArgon2Hash(encodedHash);
  if (!parsed) return true;
  return (
    parsed.params.memory < ARGON2_MEMORY_KIB ||
    parsed.params.passes < ARGON2_PASSES ||
    parsed.params.parallelism < ARGON2_PARALLELISM
  );
}

export async function verifyPasswordOrDummy(
  password: string,
  encodedHash: string | null | undefined,
): Promise<boolean> {
  if (encodedHash) return verifyPassword(password, encodedHash);
  return verifyPassword(password, DUMMY_ARGON2_HASH);
}
