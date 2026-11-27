import { describe, expect, it, vi } from 'vitest';
import { PermissionsService } from './permissions.service.js';
import type { Actor } from './auth.types.js';

const actor: Actor = { id: 'user-A', businessId: 'business-A', accountType: 'business', email: 'user@test.invalid' };

function setup(grants: Array<Record<string, unknown>>, rolePermissions: Array<Record<string, unknown>>) {
  const grantFind = vi.fn(() => ({ lean: async () => grants }));
  const permissionsFind = vi.fn(() => ({ lean: async () => rolePermissions }));
  const service = new PermissionsService({ find: grantFind } as never, { find: permissionsFind } as never);
  return { service, grantFind, permissionsFind };
}

describe('tenant-scoped RBAC', () => {
  it('limits branch grants to the assigned branch and always filters by tenant', async () => {
    const { service, grantFind, permissionsFind } = setup(
      [{ businessId: 'business-A', userId: 'user-A', roleId: 'branch-role', scopeType: 'branch', branchId: 'branch-A1' }],
      [{ roleId: 'branch-role', permission: 'branches.read' }],
    );
    expect(await service.require(actor, 'branches.read')).toEqual({ businessId: 'business-A', branchIds: ['branch-A1'] });
    expect(grantFind).toHaveBeenCalledWith({ businessId: 'business-A', userId: 'user-A', status: 'active' });
    expect(permissionsFind).toHaveBeenCalledWith({ businessId: 'business-A', roleId: { $in: ['branch-role'] } });
    await expect(service.require(actor, 'payroll.read')).rejects.toThrow();
  });

  it('combines multiple branch grants but does not widen them to tenant-wide', async () => {
    const { service } = setup(
      [{ roleId: 'r1', scopeType: 'branch', branchId: 'branch-A1' }, { roleId: 'r1', scopeType: 'branch', branchId: 'branch-A2' }],
      [{ roleId: 'r1', permission: 'attendance.read' }],
    );
    expect(await service.require(actor, 'attendance.read')).toEqual({ businessId: 'business-A', branchIds: ['branch-A1', 'branch-A2'] });
    await expect(service.assertDelegable(actor, ['attendance.read'], 'business')).rejects.toThrow();
    await expect(service.assertDelegable(actor, ['attendance.read'], 'branch', 'branch-B1')).rejects.toThrow();
    await expect(service.assertDelegable(actor, ['attendance.read'], 'branch', 'branch-A1')).resolves.toBeUndefined();
  });

  it('does not resolve permissions for platform users as business membership', async () => {
    const { service } = setup([], []);
    await expect(service.require({ ...actor, businessId: null, accountType: 'platform' }, 'branches.read')).rejects.toThrow();
  });
});
