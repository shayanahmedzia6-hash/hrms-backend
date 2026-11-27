import { describe, expect, it } from 'vitest';
import { TokenService } from './token.service.js';
import type { ConfigService } from '@nestjs/config';

const config = { getOrThrow: () => 'a-unique-test-secret-with-more-than-32-characters' } as unknown as ConfigService;

describe('access tokens', () => {
  const service = new TokenService(config);
  it('signs and verifies subject and tenant claims', async () => {
    const claims = { userId: 'user-1', businessId: 'business-A', accountType: 'business' as const, tokenVersion: 2 };
    const jwt = await service.signAccess(claims);
    expect(await service.verifyAccess(jwt)).toEqual(claims);
  });

  it('rejects tampering and wrong-signature tokens', async () => {
    const jwt = await service.signAccess({ userId: 'user-1', businessId: null, accountType: 'platform', tokenVersion: 0 });
    await expect(service.verifyAccess(jwt.slice(0, -3) + 'abc')).rejects.toThrow();
    await expect(service.verifyAccess('not.a.jwt')).rejects.toThrow();
  });
});
