import { ForbiddenException } from '@nestjs/common';

export type AccessScope = {
  businessId: string;
  /** A branch manager receives only their branch IDs; null means business-wide. */
  branchIds: string[] | null;
};

/**
 * The scope comes from VERIFIED authentication and RBAC grants, never a client body.
 * Repositories must merge this filter into the MongoDB query before fetching rows.
 */
export function scopedFilter(scope: AccessScope, branchId?: string) {
  if (!scope.businessId) throw new ForbiddenException('Missing business scope');
  if (
    branchId &&
    scope.branchIds !== null &&
    !scope.branchIds.includes(branchId)
  ) {
    throw new ForbiddenException('Outside assigned branches');
  }
  if (!branchId && scope.branchIds !== null) {
    return { businessId: scope.businessId, branchId: { $in: scope.branchIds } };
  }
  return branchId
    ? { businessId: scope.businessId, branchId }
    : { businessId: scope.businessId };
}

export function assertBusinessAccess(
  scope: AccessScope,
  requestedBusinessId: string,
) {
  if (!scope.businessId || scope.businessId !== requestedBusinessId) {
    throw new ForbiddenException('Outside assigned business');
  }
}
