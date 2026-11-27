import { z } from 'zod';

const branchInput = z.strictObject({
  code: z.string().trim().min(2).max(16).regex(/^[a-zA-Z0-9_-]+$/).transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(120),
  timezone: z.string().trim().min(3).max(80),
});

export const createBusinessInput = z.strictObject({
  code: z.string().trim().min(2).max(24).regex(/^[a-zA-Z0-9_-]+$/).transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(160),
  currency: z.string().length(3).transform((v) => v.toUpperCase()),
  timezone: z.string().trim().min(3).max(80),
  branchLimit: z.number().int().min(1).max(1000),
  subscriptionPlanCode: z.string().trim().min(2).max(40),
  branches: z.array(branchInput).max(100).default([]),
  adminEmail: z.email().max(254).transform((v) => v.toLowerCase()).optional(),
});

export const createBranchInput = branchInput;
export const adminInviteInput = z.strictObject({ adminEmail: z.email().max(254).transform((v) => v.toLowerCase()) });

export const updateBusinessInput = z.strictObject({
  branchLimit: z.number().int().min(1).max(1000).optional(),
  status: z.enum(['active', 'suspended']).optional(),
  subscriptionPlanCode: z.string().trim().min(2).max(40).optional(),
}).refine((value) => Object.keys(value).length > 0);
