import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model } from 'mongoose';
import { Branch } from '../platform/branch.schema.js';
import { Business } from '../platform/business.schema.js';
import { User } from './user.schema.js';
import { Role, RolePermission } from './role.schema.js';
import { AccessGrant } from './access-grant.schema.js';
import { UserInvitation } from './invitation.schema.js';
import { SYSTEM_ROLES, type Permission } from './permissions.js';
import { newOpaqueToken, tokenHash } from './security/token.service.js';

type GrantInput = { roleId: string; scopeType: 'business' | 'branch'; branchId?: string };
const INVITATION_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class IdentityService {
  constructor(
    @InjectModel(User.name) private users: Model<User>,
    @InjectModel(Role.name) private roles: Model<Role>,
    @InjectModel(RolePermission.name) private permissions: Model<RolePermission>,
    @InjectModel(AccessGrant.name) private grants: Model<AccessGrant>,
    @InjectModel(UserInvitation.name) private invitations: Model<UserInvitation>,
    @InjectModel(Branch.name) private branches: Model<Branch>,
    @InjectModel(Business.name) private businesses: Model<Business>,
    @InjectConnection() private connection: Connection,
  ) {}

  async seedSystemRoles(businessId: string, session: ClientSession) {
    const created = await this.roles.insertMany(
      Object.keys(SYSTEM_ROLES).map((name) => ({ businessId, name, isSystem: true })),
      { session },
    );
    const rolePermissions = created.flatMap((role) =>
      SYSTEM_ROLES[role.name].map((permission) => ({ businessId, roleId: String(role._id), permission })),
    );
    await this.permissions.insertMany(rolePermissions, { session });
    return created;
  }

  private async verifyGrant(businessId: string, input: GrantInput, session: ClientSession) {
    const role = await this.roles.findOne({ _id: input.roleId, businessId }).session(session);
    if (!role) {
      throw new NotFoundException('Role not found in business');
    }
    if (role.name === 'Business Admin' && input.scopeType !== 'business') {
      throw new ConflictException('Business Admin must have business-wide scope');
    }
    if (['Branch Manager', 'Team Lead'].includes(role.name) && input.scopeType !== 'branch') {
      throw new ConflictException(`${role.name} must be assigned to a specific branch`);
    }
    if (input.scopeType === 'branch') {
      if (!input.branchId || !(await this.branches.exists({ _id: input.branchId, businessId, status: 'active' }).session(session))) {
        throw new NotFoundException('Active branch not found in business');
      }
    } else if (input.branchId) {
      throw new ConflictException('Business-wide grants must not specify a branch');
    }
  }

  async inviteUser(businessId: string, email: string, grant: GrantInput, outerSession?: ClientSession) {
    const run = async (session: ClientSession) => {
      await this.verifyGrant(businessId, grant, session);
      if (await this.users.exists({ businessId, email }).session(session)) throw new ConflictException('User already exists in this business');
      const [user] = await this.users.create([{ businessId, email, accountType: 'business', status: 'invited', passwordHash: null }], { session });
      await this.grants.create([{ businessId, userId: String(user._id), roleId: grant.roleId, scopeType: grant.scopeType, branchId: grant.scopeType === 'branch' ? grant.branchId : null, status: 'active' }], { session });
      const token = newOpaqueToken();
      const expiresAt = new Date(Date.now() + INVITATION_MS);
      await this.invitations.create([{ businessId, userId: String(user._id), tokenHash: tokenHash(token), expiresAt, acceptedAt: null }], { session });
      // The token is returned once to the authorized inviter, never stored in plaintext.
      return { userId: String(user._id), email, invitationToken: token, expiresAt };
    };
    return outerSession ? run(outerSession) : this.connection.transaction(run);
  }

  async grantRole(businessId: string, userId: string, grant: GrantInput) {
    return this.connection.transaction(async (session) => {
      await this.verifyGrant(businessId, grant, session);
      if (!(await this.users.exists({ _id: userId, businessId, accountType: 'business' }).session(session))) {
        throw new NotFoundException('User not found in business');
      }
      const role = await this.roles.findOne({ _id: grant.roleId, businessId }).session(session);
      if (role?.name === 'Branch Manager' && await this.grants.exists({ businessId, userId, roleId: grant.roleId, scopeType: 'branch', branchId: { $ne: grant.branchId }, status: 'active' }).session(session)) {
        throw new ConflictException('Branch Manager already assigned to a different branch');
      }
      const [access] = await this.grants.create([{ businessId, userId, roleId: grant.roleId, scopeType: grant.scopeType, branchId: grant.scopeType === 'branch' ? grant.branchId : null, status: 'active' }], { session });
      return { grantId: String(access._id) };
    });
  }

  async createRole(businessId: string, name: string, permissions: Permission[]) {
    return this.connection.transaction(async (session) => {
      if (await this.roles.exists({ businessId, name }).session(session)) throw new ConflictException('Role name already exists');
      const [role] = await this.roles.create([{ businessId, name, isSystem: false }], { session });
      await this.permissions.insertMany([...new Set(permissions)].map((permission) => ({ businessId, roleId: String(role._id), permission })), { session });
      return { id: String(role._id), name, permissions: [...new Set(permissions)] };
    });
  }

  async listRoles(businessId: string) {
    const roles = await this.roles.find({ businessId }).sort({ isSystem: -1, name: 1 }).lean();
    const permissions = await this.permissions.find({ businessId, roleId: { $in: roles.map((r) => String(r._id)) } }).lean();
    return roles.map((role) => ({ id: String(role._id), name: role.name, isSystem: role.isSystem, permissions: permissions.filter((p) => p.roleId === String(role._id)).map((p) => p.permission) }));
  }

  async listUsers(businessId: string) {
    const users = await this.users.find({ businessId, accountType: 'business' }).select('email status accountType createdAt').sort({ email: 1 }).lean();
    return users.map((user) => ({ id: String(user._id), email: user.email, status: user.status }));
  }

  async listGrants(businessId: string) {
    const grants = await this.grants.find({ businessId, status: 'active' }).sort({ userId: 1 }).lean();
    return grants.map((grant) => ({ id: String(grant._id), userId: grant.userId, roleId: grant.roleId, scopeType: grant.scopeType, branchId: grant.branchId }));
  }

  async revokeGrant(businessId: string, grantId: string) {
    return this.connection.transaction(async (session) => {
      // All revocations write the same tenant row: concurrent last-admin checks serialize.
      await this.businesses.updateOne({ _id: businessId }, { $inc: { authorizationVersion: 1 } }, { session });
      const grant = await this.grants.findOne({ _id: grantId, businessId, status: 'active' }).session(session);
      if (!grant) throw new NotFoundException('Active grant not found');
      const role = await this.roles.findOne({ businessId, _id: grant.roleId }).session(session);
      if (role?.name === 'Business Admin' && grant.scopeType === 'business') {
        const others = await this.grants.find({ businessId, roleId: grant.roleId, scopeType: 'business', status: 'active', _id: { $ne: grantId } }).session(session).lean();
        const activeAdmin = await this.users.exists({ businessId, status: 'active', _id: { $in: others.map((candidate) => candidate.userId) } }).session(session);
        if (!activeAdmin) throw new ConflictException('Cannot revoke the final active Business Admin');
      }
      await this.grants.updateOne({ _id: grantId, businessId, status: 'active' }, { $set: { status: 'revoked' } }, { session });
      return { revoked: true };
    });
  }

  async requireBusinessWideScope(scope: { branchIds: string[] | null }) {
    if (scope.branchIds !== null) throw new ForbiddenException('Business-wide permission required');
  }
}
