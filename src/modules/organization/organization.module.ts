import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Department, DepartmentSchema } from './department.schema.js';
import { Employee, EmployeeSchema } from './employee.schema.js';
import { EmployeeTransfer, EmployeeTransferSchema } from './employee-transfer.schema.js';
import { Branch, BranchSchema } from '../platform/branch.schema.js';
import { User, UserSchema } from '../identity/user.schema.js';
import { AccessGrant, AccessGrantSchema } from '../identity/access-grant.schema.js';
import { OrganizationController } from './organization.controller.js';
import { OrganizationService } from './organization.service.js';
import { IdentityModule } from '../identity/identity.module.js';

@Module({
  imports: [
    IdentityModule,
    MongooseModule.forFeature([
      { name: Department.name, schema: DepartmentSchema },
      { name: Employee.name, schema: EmployeeSchema },
      { name: EmployeeTransfer.name, schema: EmployeeTransferSchema },
      { name: Branch.name, schema: BranchSchema },
      { name: User.name, schema: UserSchema },
      { name: AccessGrant.name, schema: AccessGrantSchema },
    ]),
  ],
  controllers: [OrganizationController],
  providers: [OrganizationService],
  exports: [OrganizationService],
})
export class OrganizationModule {}
