import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';
import type { AccessClaims } from './security/token.service.js';
import { hashPassword } from './security/password.js';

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

describe('identifier-only sign in', () => {
  async function setup(candidates: Record<string, unknown>[]) {
    const users = {
      find: vi.fn(() => ({ select: () => ({ limit: () => ({ lean: async () => candidates }) }) })),
    };
    const businesses = { exists: vi.fn(async () => true) };
    const sessions = { create: vi.fn(async () => ({})) };
    const tokens = { signAccess: vi.fn(async () => 'access.jwt') };
    const limiter = { assertAllowed: vi.fn(async () => {}), failure: vi.fn(async () => {}), success: vi.fn(async () => {}) };
    const mfa = { verifyLogin: vi.fn(async () => {}) };
    const service = new AuthService(users as never, businesses as never, sessions as never, {} as never, {} as never, tokens as never, {} as never, limiter as never, mfa as never);
    return { users, businesses, sessions, tokens, limiter, mfa, service };
  }

  it('detects platform account without a workspace selector or business code', async () => {
    const passwordHash = await hashPassword('correct-long-password');
    const platformUser = { _id: '507f1f77bcf86cd799439099', businessId: null, accountType: 'platform', email: 'admin@example.com', passwordHash, tokenVersion: 0, mfaEnabled: false };
    const { service, users, sessions } = await setup([platformUser]);
    const result = await service.login({ identifier: 'ADMIN@example.com', password: 'correct-long-password' });
    expect(result.mfaRequired).toBe(false);
    if (!result.mfaRequired) expect(result.account).toMatchObject({ accountType: 'platform', businessId: null });
    expect(users.find).toHaveBeenCalledWith({ email: 'admin@example.com', status: 'active' });
    expect(sessions.create).toHaveBeenCalledTimes(1);
  });

  it('refuses an ambiguous employee code across businesses instead of guessing tenant', async () => {
    const passwordHash = await hashPassword('correct-long-password');
    const common = { email: 'one@example.com', accountType: 'business', passwordHash, tokenVersion: 0, mfaEnabled: false };
    const { service, limiter, sessions, users } = await setup([
      { ...common, _id: '507f1f77bcf86cd799439001', businessId: '507f1f77bcf86cd799439002' },
      { ...common, _id: '507f1f77bcf86cd799439003', businessId: '507f1f77bcf86cd799439004' },
    ]);
    await expect(service.login({ identifier: 'EMP-001', password: 'correct-long-password' })).rejects.toThrow('Invalid credentials');
    expect(users.find).toHaveBeenCalledWith({ employeeCode: 'EMP-001', status: 'active' });
    expect(limiter.failure).toHaveBeenCalledTimes(1);
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('requests two-step verification only after a valid password, without issuing a session', async () => {
    const passwordHash = await hashPassword('correct-long-password');
    const candidate = { _id: '507f1f77bcf86cd799439001', businessId: '507f1f77bcf86cd799439002', accountType: 'business', email: 'mfa@example.com', passwordHash, tokenVersion: 0, mfaEnabled: true };
    const { service, mfa, limiter, sessions } = await setup([candidate]);
    expect(await service.login({ identifier: 'mfa@example.com', password: 'correct-long-password' })).toEqual({ mfaRequired: true });
    expect(sessions.create).not.toHaveBeenCalled();
    expect(limiter.failure).not.toHaveBeenCalled();
    const verified = await service.login({ identifier: 'mfa@example.com', password: 'correct-long-password', mfaCode: '123456' });
    expect(verified.mfaRequired).toBe(false);
    expect(mfa.verifyLogin).toHaveBeenCalledWith(candidate._id, '123456');
    expect(sessions.create).toHaveBeenCalledTimes(1);
  });
});
