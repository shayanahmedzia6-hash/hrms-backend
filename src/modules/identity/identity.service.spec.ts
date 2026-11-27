import { describe, expect, it, vi } from 'vitest';
import { IdentityService } from './identity.service.js';

describe('admin grant revocation', () => {
  it('refuses to remove the last active Business Admin even if other invitations exist', async () => {
    const grant = { roleId: 'role-admin', scopeType: 'business' };
    const grantUpdate = vi.fn();
    const grants = {
      findOne: () => ({ session: async () => grant }),
      find: () => ({ session: () => ({ lean: async () => [{ userId: 'invited-user' }] }) }),
      updateOne: grantUpdate,
    };
    const service = new IdentityService(
      { exists: () => ({ session: async () => null }) } as never,
      { findOne: () => ({ session: async () => ({ name: 'Business Admin' }) }) } as never,
      {} as never,
      grants as never,
      {} as never, {} as never,
      { updateOne: vi.fn(async () => ({ modifiedCount: 1 })) } as never,
      { transaction: (callback: (session: object) => Promise<unknown>) => callback({}) } as never,
    );
    await expect(service.revokeGrant('business-A', 'grant-A')).rejects.toThrow('final active Business Admin');
    expect(grantUpdate).not.toHaveBeenCalled();
  });
});
