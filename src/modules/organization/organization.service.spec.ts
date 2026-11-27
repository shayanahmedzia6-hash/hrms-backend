import { describe, expect, it, vi } from 'vitest';
import { OrganizationService } from './organization.service.js';

const businessScope = { businessId: 'tenant-one', branchIds: null };
const branchScope = { businessId: 'tenant-one', branchIds: ['branch-a'] };

function service(overrides: Record<string, unknown> = {}) {
  const employees = { find: vi.fn(() => ({ sort: () => ({ lean: async () => [] }) })), ...overrides };
  return { employees, instance: new OrganizationService(
    { create: vi.fn() } as never, employees as never, {} as never,
    { exists: vi.fn(async () => true) } as never,
    { exists: vi.fn(async () => true) } as never, {} as never, {} as never,
  ) };
}

describe('organization tenancy', () => {
  it('applies business and allowed branches BEFORE reading employee rows', async () => {
    const { employees, instance } = service();
    await instance.listEmployees(branchScope);
    expect(employees.find).toHaveBeenCalledWith({ businessId: 'tenant-one', branchId: { $in: ['branch-a'] } });
  });

  it('rejects cross-branch employee creation before any write', async () => {
    const { instance } = service({ create: vi.fn() });
    await expect(instance.createEmployee(branchScope, {
      branchId: 'branch-b', primaryDepartmentId: 'department-a', employeeCode: 'E01', fullName: 'Worker One',
    })).rejects.toThrow('Outside assigned branches');
  });

  it('rejects transferring an employee to an unauthorized destination branch', async () => {
    const { instance } = service();
    await expect(instance.transferEmployee(branchScope, 'employee-1', 'actor-1', {
      toBranchId: 'branch-b', toDepartmentId: 'dept-b',
    })).rejects.toThrow('Outside assigned branches');
  });

  it('does not allow branch-scoped users to create business-wide departments', async () => {
    const { instance } = service();
    await expect(instance.createDepartment(branchScope, { name: 'Finance', code: 'FIN' }))
      .rejects.toThrow('Business-wide organization permission required');
  });

  it('allows business-wide employee reads without adding a branch filter', async () => {
    const { employees, instance } = service();
    await instance.listEmployees(businessScope);
    expect(employees.find).toHaveBeenCalledWith({ businessId: 'tenant-one' });
  });
});
