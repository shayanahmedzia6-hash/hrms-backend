import { describe, expect, it, vi } from 'vitest';
import { AttendanceService } from './attendance.service.js';

describe('shift assignments', () => {
  it('filters individual employee writes to the allowed branch', async () => {
    const find = vi.fn(() => ({ session: async () => ({ _id: 'employee-1', branchId: 'branch-a', shiftTemplateId: null, save: vi.fn() }) }));
    const audit = vi.fn();
    const svc = new AttendanceService(
      { exists: async () => true } as never, { findOne: find } as never, {} as never,
      { create: audit } as never,
      { transaction: (run: (session: object) => Promise<unknown>) => run({}) } as never,
    );
    await svc.assignEmployee({ businessId: 'tenant-one', branchIds: ['branch-a'] }, 'employee-1', 'shift-1', 'actor-a');
    expect(find).toHaveBeenCalledWith({ _id: 'employee-1', businessId: 'tenant-one', branchId: { $in: ['branch-a'] } });
    expect(audit).toHaveBeenCalledOnce();
  });

  it('prevents branch-scoped users from changing tenant-wide department defaults', async () => {
    const svc = new AttendanceService({} as never, {} as never, {} as never, {} as never, {} as never);
    await expect(svc.assignDepartment({ businessId: 'tenant-one', branchIds: ['branch-a'] }, 'dept-1', null, 'actor-a'))
      .rejects.toThrow('Business-wide attendance permission required');
  });
});
