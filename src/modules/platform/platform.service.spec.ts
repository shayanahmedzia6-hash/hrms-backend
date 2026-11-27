import { describe, expect, it, vi } from 'vitest';
import { PlatformService } from './platform.service.js';

describe('subscription branch limits', () => {
  it('atomically tests the business limit before creating another branch', async () => {
    const increment = vi.fn(async () => null);
    const transactions = { transaction: (callback: (session: object) => Promise<unknown>) => callback({}) };
    const service = new PlatformService({ findOneAndUpdate: increment } as never, {} as never, transactions as never, {} as never);
    await expect(service.addBranch('507f1f77bcf86cd799439012', { code: 'NORTH', name: 'North Office', timezone: 'Asia/Karachi' })).rejects.toThrow('branch limit reached');
    expect(increment).toHaveBeenCalledWith(
      { _id: '507f1f77bcf86cd799439012', status: 'active', $expr: { $lt: ['$activeBranchCount', '$branchLimit'] } },
      { $inc: { activeBranchCount: 1 } },
      expect.objectContaining({ new: true }),
    );
  });
});
