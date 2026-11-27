import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { AccessScope } from '../../common/tenancy/tenant-scope.js';
import { AccessGrant } from './access-grant.schema.js';
import { RolePermission } from './role.schema.js';
import { PERMISSIONS, type Permission } from './permissions.js';
import type { Actor } from './auth.types.js';

@Injectable()
export class PermissionsService {
  constructor(
    @InjectModel(AccessGrant.name) private grants: Model<AccessGrant>,
    @InjectModel(RolePermission.name) private rolePermissions: Model<RolePermission>,
  ) {}

  async all(actor: Actor): Promise<Record<Permission, AccessScope | undefined>> {
    if (!actor.businessId || actor.accountType !== 'business') return {} as Record<Permission, AccessScope | undefined>;
    const grants = await this.grants.find({ businessId: actor.businessId, userId: actor.id, status: 'active' }).lean();
    const roleIds = [...new Set(grants.map((grant) => grant.roleId))];
    const permissions = await this.rolePermissions.find({ businessId: actor.businessId, roleId: { $in: roleIds } }).lean();
    const result: Partial<Record<Permission, AccessScope>> = {};

    for (const permission of PERMISSIONS) {
      const allowedRoleIds = new Set(permissions.filter((p) => p.permission === permission).map((p) => p.roleId));
      const matching = grants.filter((grant) => allowedRoleIds.has(grant.roleId));
      if (!matching.length) continue;
      const branchWide = matching.some((grant) => grant.scopeType === 'business');
      const branchIds = branchWide ? null : [...new Set(matching.filter((grant) => grant.scopeType === 'branch' && grant.branchId).map((grant) => grant.branchId as string))];
      if (branchIds?.length === 0) continue;
      result[permission] = { businessId: actor.businessId, branchIds };
    }
    return result as Record<Permission, AccessScope | undefined>;
  }

  async require(actor: Actor, permission: Permission): Promise<AccessScope> {
    const scope = (await this.all(actor))[permission];
    if (!scope) throw new ForbiddenException(`Missing permission: ${permission}`);
    return scope;
  }

  async assertDelegable(
    actor: Actor,
    wanted: readonly string[],
    scopeType: 'business' | 'branch',
    branchId?: string,
  ) {
    const owned = await this.all(actor);
    for (const permission of wanted) {
      const scope = owned[permission as Permission];
      if (!scope) throw new ForbiddenException('Cannot grant a permission you do not hold');
      if (scopeType === 'business' && scope.branchIds !== null) {
        throw new ForbiddenException('Cannot grant wider scope than your own');
      }
      if (scopeType === 'branch' && scope.branchIds !== null && (!branchId || !scope.branchIds.includes(branchId))) {
        throw new ForbiddenException('Cannot grant access outside your branches');
      }
    }
  }

  async permissionsForRole(businessId: string, roleId: string) {
    const entries = await this.rolePermissions.find({ businessId, roleId }).lean();
    return entries.map((entry) => entry.permission);
  }
}
