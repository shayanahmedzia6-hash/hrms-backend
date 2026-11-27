import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { parseInput } from '../../common/http/parse-input.js';
import { BusinessPermissionGuard, RequirePermission } from '../identity/guards.js';
import type { AuthenticatedRequest } from '../identity/auth.types.js';
import { IdentityService } from '../identity/identity.service.js';
import { createRoleInput, grantRoleInput, inviteUserInput } from '../identity/identity.dto.js';
import { PERMISSIONS } from '../identity/permissions.js';
import { PermissionsService } from '../identity/permissions.service.js';
import { PlatformService } from './platform.service.js';
import { createBranchInput } from './platform.dto.js';

@Controller('business')
@UseGuards(BusinessPermissionGuard)
export class BusinessController {
  constructor(
    private platform: PlatformService,
    private identities: IdentityService,
    private permissions: PermissionsService,
  ) {}

  @Get('profile')
  @RequirePermission('business.read')
  profile(@Req() req: AuthenticatedRequest) { return this.platform.getBusiness(req.actor.businessId!); }

  @Get('branches')
  @RequirePermission('branches.read')
  branches(@Req() req: AuthenticatedRequest) { return this.platform.listBranches(req.accessScope!); }

  @Post('branches')
  @RequirePermission('branches.manage')
  async addBranch(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    await this.identities.requireBusinessWideScope(req.accessScope!);
    return this.platform.addBranch(req.actor.businessId!, parseInput(createBranchInput, body));
  }

  @Get('roles')
  @RequirePermission('roles.read')
  async roles(@Req() req: AuthenticatedRequest) {
    await this.identities.requireBusinessWideScope(req.accessScope!);
    return this.identities.listRoles(req.actor.businessId!);
  }

  @Get('permissions')
  @RequirePermission('roles.read')
  permissionsList() { return PERMISSIONS; }

  @Post('roles')
  @RequirePermission('roles.manage')
  async createRole(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    await this.identities.requireBusinessWideScope(req.accessScope!);
    const input = parseInput(createRoleInput, body);
    await this.permissions.assertDelegable(req.actor, input.permissions, 'business');
    return this.identities.createRole(req.actor.businessId!, input.name, input.permissions);
  }

  @Get('users')
  @RequirePermission('users.read')
  async users(@Req() req: AuthenticatedRequest) {
    await this.identities.requireBusinessWideScope(req.accessScope!);
    return this.identities.listUsers(req.actor.businessId!);
  }

  @Post('invitations')
  @RequirePermission('users.invite')
  async invite(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    await this.identities.requireBusinessWideScope(req.accessScope!);
    const input = parseInput(inviteUserInput, body);
    const rolePermissions = await this.permissions.permissionsForRole(req.actor.businessId!, input.roleId);
    await this.permissions.assertDelegable(req.actor, rolePermissions, input.scopeType, input.branchId);
    return this.identities.inviteUser(req.actor.businessId!, input.email, input);
  }

  @Post('grants')
  @RequirePermission('grants.manage')
  async grant(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    await this.identities.requireBusinessWideScope(req.accessScope!);
    const input = parseInput(grantRoleInput, body);
    const rolePermissions = await this.permissions.permissionsForRole(req.actor.businessId!, input.roleId);
    await this.permissions.assertDelegable(req.actor, rolePermissions, input.scopeType, input.branchId);
    return this.identities.grantRole(req.actor.businessId!, input.userId, input);
  }

  @Get('grants')
  @RequirePermission('grants.manage')
  async grants(@Req() req: AuthenticatedRequest) {
    await this.identities.requireBusinessWideScope(req.accessScope!);
    return this.identities.listGrants(req.actor.businessId!);
  }

  @Patch('grants/:grantId/revoke')
  @RequirePermission('grants.manage')
  async revoke(@Req() req: AuthenticatedRequest, @Param('grantId') grantId: string) {
    await this.identities.requireBusinessWideScope(req.accessScope!);
    const id = parseInput(z.string().regex(/^[0-9a-fA-F]{24}$/), grantId);
    return this.identities.revokeGrant(req.actor.businessId!, id);
  }
}
