import { z } from 'zod';

export const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

export const createDepartmentInput = z.strictObject({
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,20}$/),
});

export const createEmployeeInput = z.strictObject({
  branchId: objectId,
  primaryDepartmentId: objectId,
  employeeCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,30}$/),
  fullName: z.string().trim().min(2).max(160),
  userId: objectId.optional(),
  jobTitle: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(40).optional(),
  hireDate: z.iso.date().optional(),
});

export const updateEmployeeInput = z.strictObject({
  fullName: z.string().trim().min(2).max(160).optional(),
  jobTitle: z.string().trim().max(100).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  hireDate: z.iso.date().nullable().optional(),
  status: z.enum(['active', 'inactive', 'terminated']).optional(),
}).refine((data) => Object.keys(data).length > 0, 'No changes provided');

export const transferEmployeeInput = z.strictObject({
  toBranchId: objectId,
  toDepartmentId: objectId,
  reason: z.string().trim().max(300).optional(),
});

export const linkAccountInput = z.strictObject({ userId: objectId });
