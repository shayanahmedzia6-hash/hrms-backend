import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';
import type { AccessClaims } from './security/token.service.js';

const claims: AccessClaims = { userId: '507f1f77bcf86cd799439011', businessId: '507f1f77bcf86cd799439012', accountType: 'business', tokenVersion: 3 };
const user = { _id: claims.userId, email: 'employee@example.com', businessId: claims.businessId, accountType: 'business', tokenVersion: 3, status: 'active' };

function models() {
  const findUser = vi.fn(() => ({ lean: async () => user }));
  const rotateSession = vi.fn()
    .mockResolvedValueOnce({ _id: 'session-id' })
    .mockResolvedValueOnce(null);
  const sessions = {
    findOne: vi.fn(() => ({ lean: async () => ({ _id: 'session-id', userId: user._id, businessId: claims.businessId, tokenVersion: 3 }) })),
    findOneAndUpdate: rotateSession,
  };
  const tokens = {
    verifyAccess: vi.fn(async () => claims),
    signAccess: vi.fn(async () => 'signed.jwt.token'),
  };
  const businesses = { exists: vi.fn(async () => true) };
  const service = new AuthService(
    { findOne: findUser } as never,
    businesses as never,
    sessions as never,
    {} as never, {} as never,
    tokens as never, {} as never, {} as never, {} as never,
  );
  return { service, findUser, rotateSession, businesses, sessions, tokens };
}

describe('authenticated sessions', () => {
  it('verifies the signed user, tenant and token version again against MongoDB', async () => {
    const { service, findUser, businesses } = models();
    expect(await service.authenticate('signed.jwt.token')).toEqual({ id: user._id, email: user.email, businessId: claims.businessId, accountType: 'business' });
    expect(findUser).toHaveBeenCalledWith({ _id: claims.userId, businessId: claims.businessId, accountType: 'business', tokenVersion: claims.tokenVersion, status: 'active' });
    expect(businesses.exists).toHaveBeenCalledWith({ _id: claims.businessId, status: 'active' });
  });

  it('rotates refresh tokens atomically; the old token cannot be used twice', async () => {
    const { service, sessions, rotateSession } = models();
    const first = await service.refresh('some-old-refresh-token');
    expect(first.accessToken).toBe('signed.jwt.token');
    expect(first.refreshToken).not.toBe('some-old-refresh-token');
    expect(rotateSession).toHaveBeenCalledWith(
      expect.objectContaining({ _id: 'session-id', tokenHash: expect.any(String), revokedAt: null }),
      { $set: { tokenHash: expect.any(String), expiresAt: expect.any(Date) } },
      { new: true },
    );
    await expect(service.refresh('some-old-refresh-token')).rejects.toThrow('already used');
    expect(sessions.findOne).toHaveBeenCalledTimes(2);
  });
});
