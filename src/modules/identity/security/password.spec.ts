import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('stores a salted hash and rejects an incorrect password', async () => {
    const first = await hashPassword('a strong test password');
    const second = await hashPassword('a strong test password');
    expect(first).not.toBe(second);
    expect(first).not.toContain('a strong test password');
    expect(await verifyPassword('a strong test password', first)).toBe(true);
    expect(await verifyPassword('wrong password', first)).toBe(false);
    expect(await verifyPassword('anything', null)).toBe(false);
  });
});
