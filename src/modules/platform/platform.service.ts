import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { isValidObjectId } from 'mongoose';
import type { Connection, Model } from 'mongoose';
import { IdentityService } from '../identity/identity.service.js';
import { Business } from './business.schema.js';
import { Branch } from './branch.schema.js';
import type { z } from 'zod';
import type { createBusinessInput, createBranchInput, updateBusinessInput } from './platform.dto.js';
import { scopedFilter, type AccessScope } from '../../common/tenancy/tenant-scope.js';

function validId(id: string) {
  if (!isValidObjectId(id)) throw new BadRequestException('Invalid business identifier');
}

function translateDuplicate(error: unknown): never {
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
    throw new ConflictException('Business or branch code already in use');
  }
  throw error;
}

@Injectable()
export class PlatformService {
  constructor(
    @InjectModel(Business.name) private businesses: Model<Business>,
    @InjectModel(Branch.name) private branches: Model<Branch>,
    @InjectConnection() private connection: Connection,
    private identities: IdentityService,
  ) {}

  async createBusiness(input: z.infer<typeof createBusinessInput>) {
    if (input.branches.length > input.branchLimit) throw new BadRequestException('Initial branches exceed subscription branch limit');
    if (new Set(input.branches.map((b) => b.code)).size !== input.branches.length) {
      throw new BadRequestException('Duplicate branch codes');
    }
    try {
      return await this.connection.transaction(async (session) => {
        const [business] = await this.businesses.create([{ code: input.code, name: input.name, currency: input.currency, timezone: input.timezone, branchLimit: input.branchLimit, activeBranchCount: input.branches.length, subscriptionPlanCode: input.subscriptionPlanCode, status: 'active' }], { session });
        const businessId = String(business._id);
        if (input.branches.length) await this.branches.insertMany(input.branches.map((branch) => ({ ...branch, businessId, status: 'active' })), { session });
        const roles = await this.identities.seedSystemRoles(businessId, session);
        const admin = input.adminEmail
          ? await this.identities.inviteUser(businessId, input.adminEmail, { roleId: String(roles.find((role) => role.name === 'Business Admin')!._id), scopeType: 'business' }, session)
          : null;
        return { businessId, code: business.code, branchLimit: business.branchLimit, activeBranchCount: business.activeBranchCount, adminInvitation: admin };
      });
    } catch (error) { translateDuplicate(error); }
  }

  async listBusinesses() {
    const businesses = await this.businesses.find().sort({ createdAt: -1 }).lean();
    return businesses.map((business) => ({ id: String(business._id), code: business.code, name: business.name, currency: business.currency, timezone: business.timezone, status: business.status, branchLimit: business.branchLimit, activeBranchCount: business.activeBranchCount, subscriptionPlanCode: business.subscriptionPlanCode }));
  }

  async getBusiness(businessId: string) {
    validId(businessId);
    const business = await this.businesses.findById(businessId).lean();
    if (!business) throw new NotFoundException('Business not found');
    return { id: String(business._id), code: business.code, name: business.name, currency: business.currency, timezone: business.timezone, status: business.status, branchLimit: business.branchLimit, activeBranchCount: business.activeBranchCount, subscriptionPlanCode: business.subscriptionPlanCode };
  }

  async updateBusiness(businessId: string, input: z.infer<typeof updateBusinessInput>) {
    validId(businessId);
    const current = await this.getBusiness(businessId);
    if (input.branchLimit !== undefined && input.branchLimit < current.activeBranchCount) {
      throw new ConflictException('Cannot reduce limit below active branch count');
    }
    const updated = await this.businesses.findOneAndUpdate(
      { _id: businessId, ...(input.branchLimit !== undefined ? { $expr: { $lte: ['$activeBranchCount', input.branchLimit] } } : {}) },
      { $set: input },
      { new: true },
    );
    if (!updated) throw new ConflictException('Branch count changed while updating the limit');
    return this.getBusiness(businessId);
  }

  async listBranches(scope: AccessScope) {
    const branches = await this.branches.find({ ...scopedFilter(scope), status: 'active' }).sort({ code: 1 }).lean();
    return branches.map((branch) => ({ id: String(branch._id), businessId: branch.businessId, code: branch.code, name: branch.name, timezone: branch.timezone }));
  }

  async addBranch(businessId: string, input: z.infer<typeof createBranchInput>) {
    validId(businessId);
    try {
      return await this.connection.transaction(async (session) => {
        const business = await this.businesses.findOneAndUpdate(
          { _id: businessId, status: 'active', $expr: { $lt: ['$activeBranchCount', '$branchLimit'] } },
          { $inc: { activeBranchCount: 1 } },
          { new: true, session },
        );
        if (!business) throw new ConflictException('Business unavailable or branch limit reached');
        const [branch] = await this.branches.create([{ businessId, ...input, status: 'active' }], { session });
        return { id: String(branch._id), businessId, code: branch.code, name: branch.name, timezone: branch.timezone };
      });
    } catch (error) { translateDuplicate(error); }
  }

  async inviteBusinessAdmin(businessId: string, email: string) {
    const business = await this.getBusiness(businessId);
    if (business.status !== 'active') throw new ConflictException('Business is not active');
    const roles = await this.identities.listRoles(businessId);
    const adminRole = roles.find((role) => role.name === 'Business Admin' && role.isSystem);
    if (!adminRole) throw new ConflictException('Business Admin role missing');
    return this.identities.inviteUser(businessId, email, { roleId: adminRole.id, scopeType: 'business' });
  }
}
