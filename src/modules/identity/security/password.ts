import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 64;
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, KEY_LENGTH, COST, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await derive(password, salt);
  return `scrypt-v1:${salt.toString('base64url')}:${hash.toString('base64url')}`;
}

export async function verifyPassword(
  password: string,
  stored: string | null,
): Promise<boolean> {
  const parts = stored?.split(':');
  const valid = parts?.length === 3 && parts[0] === 'scrypt-v1';
  // Perform an expensive comparison even if the account doesn't exist.
  const salt = valid ? Buffer.from(parts[1], 'base64url') : Buffer.alloc(16);
  const expected = valid ? Buffer.from(parts[2], 'base64url') : Buffer.alloc(KEY_LENGTH);
  const actual = await derive(password, salt);
  return Boolean(valid && expected.length === KEY_LENGTH && timingSafeEqual(actual, expected));
}
