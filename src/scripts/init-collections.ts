import { existsSync } from 'node:fs';
import { connect, disconnect, model, type Schema } from 'mongoose';
import { Business, BusinessSchema } from '../modules/platform/business.schema.js';
import { Branch, BranchSchema } from '../modules/platform/branch.schema.js';
import { User, UserSchema } from '../modules/identity/user.schema.js';
import { Role, RoleSchema, RolePermission, RolePermissionSchema } from '../modules/identity/role.schema.js';
import { AccessGrant, AccessGrantSchema } from '../modules/identity/access-grant.schema.js';
import { UserInvitation, UserInvitationSchema } from '../modules/identity/invitation.schema.js';
import { AuthSession, AuthSessionSchema } from '../modules/identity/session.schema.js';
import { LoginAttempt, LoginAttemptSchema } from '../modules/identity/login-attempt.schema.js';
import { Department, DepartmentSchema } from '../modules/organization/department.schema.js';
import { Employee, EmployeeSchema } from '../modules/organization/employee.schema.js';
import { EmployeeTransfer, EmployeeTransferSchema } from '../modules/organization/employee-transfer.schema.js';
import { ShiftTemplate, ShiftTemplateSchema, RawPunchEvent, RawPunchEventSchema, ShiftAssignmentEvent, ShiftAssignmentEventSchema } from '../modules/attendance/shift-template.schema.js';
import { EmployeeRequest, EmployeeRequestSchema } from '../modules/requests/request.schema.js';
import { PayrollPeriod, PayrollPeriodSchema, PayrollRun, PayrollRunSchema } from '../modules/payroll/payroll-run.schema.js';
import { Account, AccountSchema } from '../modules/finance/account.schema.js';
import { JournalEntry, JournalEntrySchema, JournalLine, JournalLineSchema } from '../modules/finance/journal.schema.js';

// Safe setup: no demo rows, no drops, no destructive index synchronization.
// It only creates missing collections and their indexes in the configured Atlas database.
if (existsSync('.env')) process.loadEnvFile('.env');
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI must be set in the backend .env');

const schemas: Array<[string, Schema]> = [
  [Business.name, BusinessSchema], [Branch.name, BranchSchema],
  [User.name, UserSchema], [Role.name, RoleSchema], [RolePermission.name, RolePermissionSchema],
  [AccessGrant.name, AccessGrantSchema], [UserInvitation.name, UserInvitationSchema],
  [AuthSession.name, AuthSessionSchema], [LoginAttempt.name, LoginAttemptSchema],
  [Department.name, DepartmentSchema], [Employee.name, EmployeeSchema], [EmployeeTransfer.name, EmployeeTransferSchema],
  [ShiftTemplate.name, ShiftTemplateSchema], [RawPunchEvent.name, RawPunchEventSchema],
  [ShiftAssignmentEvent.name, ShiftAssignmentEventSchema],
  [EmployeeRequest.name, EmployeeRequestSchema], [PayrollPeriod.name, PayrollPeriodSchema], [PayrollRun.name, PayrollRunSchema],
  [Account.name, AccountSchema], [JournalEntry.name, JournalEntrySchema], [JournalLine.name, JournalLineSchema],
];

await connect(uri, { dbName: process.env.MONGODB_DB_NAME ?? 'hrms' });
try {
  for (const [name, schema] of schemas) {
    const collection = schema.get('collection') as string;
    const registered = model(name, schema);
    const exists = await registered.db.db!.listCollections({ name: collection }, { nameOnly: true }).hasNext();
    if (!exists) await registered.createCollection();
    await registered.createIndexes();
    process.stdout.write(`${collection}: ${exists ? 'exists' : 'created'}, indexes checked\n`);
  }
  process.stdout.write('Collection setup complete. No business or employee records were inserted.\n');
} finally {
  await disconnect();
}
