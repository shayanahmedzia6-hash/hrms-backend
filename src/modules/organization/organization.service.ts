import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import type { z } from 'zod';
import { scopedFilter, type AccessScope } from '../../common/tenancy/tenant-scope.js';
import { Branch } from '../platform/branch.schema.js';
import { User } from '../identity/user.schema.js';
import { AccessGrant } from '../identity/access-grant.schema.js';
import { Department } from './department.schema.js';
import { Employee } from './employee.schema.js';
import { EmployeeTransfer } from './employee-transfer.schema.js';
import type { createDepartmentInput, createEmployeeInput, updateEmployeeInput, transferEmployeeInput } from './organization.dto.js';

function duplicateAsConflict(error: unknown): never {
  if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
    throw new ConflictException('Employee code, department code or linked user already exists');
  }
  throw error;
}

function ensureBusinessWide(scope: AccessScope) {
  if (scope.branchIds !== null) throw new ForbiddenException('Business-wide organization permission required');
}

function employeeView(employee: Employee & { _id: unknown }) {
  return {
    id: String(employee._id), businessId: employee.businessId, branchId: employee.branchId,
    primaryDepartmentId: employee.primaryDepartmentId, employeeCode: employee.employeeCode,
    fullName: employee.fullName, userId: employee.userId ?? null,
    jobTitle: employee.jobTitle ?? null, phone: employee.phone ?? null,
    hireDate: employee.hireDate ?? null, status: employee.status,
    shiftTemplateId: employee.shiftTemplateId ?? null,
  };
}

@Injectable()
export class OrganizationService {
  constructor(
    @InjectModel(Department.name) private departments: Model<Department>,
    @InjectModel(Employee.name) private employees: Model<Employee>,
    @InjectModel(EmployeeTransfer.name) private transfers: Model<EmployeeTransfer>,
    @InjectModel(Branch.name) private branches: Model<Branch>,
    @InjectModel(User.name) private users: Model<User>,
    @InjectModel(AccessGrant.name) private grants: Model<AccessGrant>,
    @InjectConnection() private connection: Connection,
  ) {}

  async listDepartments(scope: AccessScope) {
    // Departments are business-level entities, shared across the tenant's branches.
    const items = await this.departments.find({ businessId: scope.businessId }).sort({ name: 1 }).lean();
    return items.map((item) => ({ id: String(item._id), name: item.name, code: item.code,
      active: item.active, defaultShiftTemplateId: item.defaultShiftTemplateId ?? null }));
  }

  async createDepartment(scope: AccessScope, input: z.infer<typeof createDepartmentInput>) {
    ensureBusinessWide(scope);
    try {
      const department = await this.departments.create({ businessId: scope.businessId, ...input, active: true });
      return { id: String(department._id), code: department.code, name: department.name, active: true };
    } catch (error) { duplicateAsConflict(error); }
  }

  async listEmployees(scope: AccessScope, branchId?: string) {
    const items = await this.employees.find(scopedFilter(scope, branchId)).sort({ fullName: 1 }).lean();
    return items.map(employeeView);
  }

  async getEmployee(scope: AccessScope, employeeId: string) {
    const employee = await this.employees.findOne({ _id: employeeId, ...scopedFilter(scope) }).lean();
    if (!employee) throw new NotFoundException('Employee not found in accessible branches');
    return employeeView(employee);
  }

  private async checkAssignment(businessId: string, branchId: string, departmentId: string) {
    const [branch, department] = await Promise.all([
      this.branches.exists({ _id: branchId, businessId, status: 'active' }),
      this.departments.exists({ _id: departmentId, businessId, active: true }),
    ]);
    if (!branch) throw new NotFoundException('Active branch not found in this business');
    if (!department) throw new NotFoundException('Active department not found in this business');
  }

  private async checkLinkedUserAccess(businessId: string, branchId: string, userId: string) {
    const permitted = await this.grants.exists({ businessId, userId, status: 'active', $or: [
      { scopeType: 'business' }, { scopeType: 'branch', branchId },
    ] });
    if (!permitted) throw new ConflictException('Linked account needs an active grant for this branch');
  }

  async createEmployee(scope: AccessScope, input: z.infer<typeof createEmployeeInput>) {
    scopedFilter(scope, input.branchId);
    await this.checkAssignment(scope.businessId, input.branchId, input.primaryDepartmentId);
    if (input.userId && !(await this.users.exists({ _id: input.userId, businessId: scope.businessId, accountType: 'business' }))) {
      throw new NotFoundException('Linked account not found in this business');
    }
    if (input.userId) await this.checkLinkedUserAccess(scope.businessId, input.branchId, input.userId);
    try {
      return await this.connection.transaction(async (session) => {
        const [employee] = await this.employees.create([{
          ...input, businessId: scope.businessId, status: 'active',
          userId: input.userId ?? null, shiftTemplateId: null,
          hireDate: input.hireDate ? new Date(input.hireDate) : null,
        }], { session });
        if (input.userId) {
          const linked = await this.users.findOneAndUpdate(
            { _id: input.userId, businessId: scope.businessId, accountType: 'business', employeeCode: null },
            { $set: { employeeCode: employee.employeeCode } }, { session, new: true },
          );
          if (!linked) throw new ConflictException('User account already linked to an employee code');
        }
        return employeeView(employee);
      });
    } catch (error) { duplicateAsConflict(error); }
  }

  async linkAccount(scope: AccessScope, employeeId: string, userId: string) {
    ensureBusinessWide(scope);
    const existing = await this.employees.findOne({ _id: employeeId, businessId: scope.businessId, userId: null });
    if (!existing) throw new NotFoundException('Unlinked employee not found');
    await this.checkLinkedUserAccess(scope.businessId, existing.branchId, userId);
    try {
      return await this.connection.transaction(async (session) => {
        const employee = await this.employees.findOne({ _id: employeeId, businessId: scope.businessId, userId: null }).session(session);
        if (!employee) throw new NotFoundException('Unlinked employee not found');
        const account = await this.users.findOneAndUpdate(
          { _id: userId, businessId: scope.businessId, accountType: 'business', employeeCode: null },
          { $set: { employeeCode: employee.employeeCode } }, { session, new: true },
        );
        if (!account) throw new ConflictException('Account already linked or not in this business');
        const linked = await this.employees.findOneAndUpdate(
          { _id: employeeId, businessId: scope.businessId, userId: null },
          { $set: { userId } }, { session, new: true },
        );
        if (!linked) throw new ConflictException('Employee link changed; retry');
        return employeeView(linked);
      });
    } catch (error) { duplicateAsConflict(error); }
  }

  async updateEmployee(scope: AccessScope, employeeId: string, input: z.infer<typeof updateEmployeeInput>) {
    const updated = await this.employees.findOneAndUpdate(
      { _id: employeeId, ...scopedFilter(scope) },
      { $set: { ...input, ...(input.hireDate !== undefined ? { hireDate: input.hireDate ? new Date(input.hireDate) : null } : {}) } },
      { new: true, runValidators: true },
    );
    if (!updated) throw new NotFoundException('Employee not found in accessible branches');
    return employeeView(updated);
  }

  async transferEmployee(scope: AccessScope, employeeId: string, actorId: string, input: z.infer<typeof transferEmployeeInput>) {
    // A transfer crossing branches must be authorized on BOTH source and destination.
    scopedFilter(scope, input.toBranchId);
    await this.checkAssignment(scope.businessId, input.toBranchId, input.toDepartmentId);
    return this.connection.transaction(async (session) => {
      const employee = await this.employees.findOne({ _id: employeeId, ...scopedFilter(scope) }).session(session);
      if (!employee) throw new NotFoundException('Employee not found in accessible branches');
      if (employee.userId) await this.checkLinkedUserAccess(scope.businessId, input.toBranchId, employee.userId);
      if (employee.branchId === input.toBranchId && employee.primaryDepartmentId === input.toDepartmentId) {
        throw new ConflictException('Employee is already in this branch and department');
      }
      const updated = await this.employees.findOneAndUpdate(
          { _id: employeeId, businessId: scope.businessId, branchId: employee.branchId,
            primaryDepartmentId: employee.primaryDepartmentId },
          { $set: { branchId: input.toBranchId, primaryDepartmentId: input.toDepartmentId, shiftTemplateId: null } },
          { new: true, session },
        );
      if (!updated) throw new ConflictException('Employee assignment changed; retry the transfer');
      await this.transfers.create([{
          businessId: scope.businessId, employeeId, fromBranchId: employee.branchId,
          toBranchId: input.toBranchId, fromDepartmentId: employee.primaryDepartmentId,
          toDepartmentId: input.toDepartmentId, reason: input.reason ?? null,
          transferredByUserId: actorId, transferredAt: new Date(),
        }], { session });
      return employeeView(updated);
    });
  }

  async transferHistory(scope: AccessScope, employeeId: string) {
    await this.getEmployee(scope, employeeId);
    const items = await this.transfers.find({ businessId: scope.businessId, employeeId }).sort({ transferredAt: -1 }).lean();
    return items.map((item) => ({
      id: String(item._id), fromBranchId: item.fromBranchId, toBranchId: item.toBranchId,
      fromDepartmentId: item.fromDepartmentId, toDepartmentId: item.toDepartmentId,
      transferredByUserId: item.transferredByUserId, transferredAt: item.transferredAt, reason: item.reason,
    }));
  }
}
