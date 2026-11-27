import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import type { z } from 'zod';
import { scopedFilter, type AccessScope } from '../../common/tenancy/tenant-scope.js';
import { Employee } from '../organization/employee.schema.js';
import { Department } from '../organization/department.schema.js';
import { ShiftAssignmentEvent, ShiftTemplate } from './shift-template.schema.js';
import type { createShiftInput } from './attendance.dto.js';

function businessWide(scope: AccessScope) {
  if (scope.branchIds !== null) throw new ForbiddenException('Business-wide attendance permission required');
}

@Injectable()
export class AttendanceService {
  constructor(
    @InjectModel(ShiftTemplate.name) private shifts: Model<ShiftTemplate>,
    @InjectModel(Employee.name) private employees: Model<Employee>,
    @InjectModel(Department.name) private departments: Model<Department>,
    @InjectModel(ShiftAssignmentEvent.name) private events: Model<ShiftAssignmentEvent>,
    @InjectConnection() private connection: Connection,
  ) {}

  async listShifts(scope: AccessScope) {
    const shifts = await this.shifts.find({ businessId: scope.businessId, active: true }).sort({ name: 1 }).lean();
    return shifts.map((shift) => ({ id: String(shift._id), name: shift.name, startTimeLocal: shift.startTimeLocal,
      endTimeLocal: shift.endTimeLocal, timezone: shift.timezone, graceMinutes: shift.graceMinutes }));
  }

  async createShift(scope: AccessScope, input: z.infer<typeof createShiftInput>, actorId: string) {
    businessWide(scope);
    const shift = await this.shifts.create({ ...input, businessId: scope.businessId, active: true, createdByUserId: actorId });
    return { id: String(shift._id), ...input };
  }

  private async checkShift(scope: AccessScope, id: string | null) {
    if (id && !(await this.shifts.exists({ _id: id, businessId: scope.businessId, active: true }))) {
      throw new NotFoundException('Active shift not found in business');
    }
  }

  async assignEmployee(scope: AccessScope, employeeId: string, shiftTemplateId: string | null, actorId: string) {
    await this.checkShift(scope, shiftTemplateId);
    return this.connection.transaction(async (session) => {
      const employee = await this.employees.findOne({ _id: employeeId, ...scopedFilter(scope) }).session(session);
      if (!employee) throw new NotFoundException('Employee not found in accessible branches');
      if ((employee.shiftTemplateId ?? null) !== shiftTemplateId) {
        const previousShiftTemplateId = employee.shiftTemplateId ?? null;
        employee.shiftTemplateId = shiftTemplateId;
        await employee.save({ session });
        await this.events.create([{ businessId: scope.businessId, targetType: 'employee', targetId: employeeId,
          branchId: employee.branchId, previousShiftTemplateId,
          newShiftTemplateId: shiftTemplateId, changedByUserId: actorId, changedAt: new Date() }], { session });
      }
      return { employeeId: String(employee._id), shiftTemplateId: employee.shiftTemplateId ?? null };
    });
  }

  async assignDepartment(scope: AccessScope, departmentId: string, shiftTemplateId: string | null, actorId: string) {
    businessWide(scope);
    await this.checkShift(scope, shiftTemplateId);
    return this.connection.transaction(async (session) => {
      const department = await this.departments.findOne({ _id: departmentId, businessId: scope.businessId, active: true }).session(session);
      if (!department) throw new NotFoundException('Active department not found in business');
      if ((department.defaultShiftTemplateId ?? null) !== shiftTemplateId) {
        const previousShiftTemplateId = department.defaultShiftTemplateId ?? null;
        department.defaultShiftTemplateId = shiftTemplateId;
        await department.save({ session });
        await this.events.create([{ businessId: scope.businessId, targetType: 'department', targetId: departmentId,
          previousShiftTemplateId, newShiftTemplateId: shiftTemplateId,
          changedByUserId: actorId, changedAt: new Date() }], { session });
      }
      return { departmentId: String(department._id), defaultShiftTemplateId: department.defaultShiftTemplateId ?? null };
    });
  }
}
