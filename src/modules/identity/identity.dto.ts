import { z } from 'zod';
import { PERMISSIONS } from './permissions.js';

export const inviteUserInput = z.strictObject({
  email: z.email().max(254).transform((value) => value.toLowerCase()),
  roleId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  scopeType: z.enum(['business', 'branch']),
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
});

export const createRoleInput = z.strictObject({
  name: z.string().trim().min(2).max(64),
  permissions: z.array(z.enum(PERMISSIONS)).min(1).max(PERMISSIONS.length),
});

export const grantRoleInput = z.strictObject({
  userId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  roleId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  scopeType: z.enum(['business', 'branch']),
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
});
