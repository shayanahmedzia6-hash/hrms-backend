import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  ShiftTemplate,
  ShiftTemplateSchema,
  RawPunchEvent,
  RawPunchEventSchema,
  ShiftAssignmentEvent,
  ShiftAssignmentEventSchema,
} from './shift-template.schema.js';
import { Department, DepartmentSchema } from '../organization/department.schema.js';
import { Employee, EmployeeSchema } from '../organization/employee.schema.js';
import { AttendanceController } from './attendance.controller.js';
import { AttendanceService } from './attendance.service.js';
import { IdentityModule } from '../identity/identity.module.js';

@Module({
  imports: [
    IdentityModule,
    MongooseModule.forFeature([
      { name: ShiftTemplate.name, schema: ShiftTemplateSchema },
      { name: RawPunchEvent.name, schema: RawPunchEventSchema },
      { name: ShiftAssignmentEvent.name, schema: ShiftAssignmentEventSchema },
      { name: Department.name, schema: DepartmentSchema },
      { name: Employee.name, schema: EmployeeSchema },
    ]),
  ],
  controllers: [AttendanceController],
  providers: [AttendanceService],
})
export class AttendanceModule {}
