import { describe, expect, it } from 'vitest';
import { assertBusinessAccess, scopedFilter } from './tenant-scope.js';

describe('tenant scope', () => {
  it('always enforces tenant scope', () => {
    expect(scopedFilter({ businessId: 'T-A', branchIds: null })).toEqual({
      businessId: 'T-A',
    });
    expect(() =>
      assertBusinessAccess({ businessId: 'T-A', branchIds: null }, 'T-B'),
    ).toThrow();
  });
  it('limits branch manager to own branch', () => {
    const scope = { businessId: 'T-A', branchIds: ['BR-A-01'] };
    expect(scopedFilter(scope)).toEqual({
      businessId: 'T-A',
      branchId: { $in: ['BR-A-01'] },
    });
    expect(() => scopedFilter(scope, 'BR-A-02')).toThrow();
    expect(scopedFilter(scope, 'BR-A-01')).toEqual({
      businessId: 'T-A',
      branchId: 'BR-A-01',
    });
  });
  it('rejects an empty tenant identity', () => {
    expect(() => scopedFilter({ businessId: '', branchIds: null })).toThrow();
  });
});
