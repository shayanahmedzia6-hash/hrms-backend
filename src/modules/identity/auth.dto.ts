import { z } from 'zod';

const email = z.email().max(254).transform((value) => value.toLowerCase());
const password = z.string().min(12).max(128);

export const loginInput = z.strictObject({
  email,
  password: z.string().min(1).max(128),
  accountType: z.enum(['platform', 'business']),
  businessCode: z.string().trim().min(2).max(32).optional(),
  mfaCode: z.string().min(6).max(32).optional(),
});

export const acceptInvitationInput = z.strictObject({ token: z.string().min(30), password });
export const changePasswordInput = z.strictObject({ currentPassword: z.string().min(1), newPassword: password });
export const mfaSetupInput = z.strictObject({ currentPassword: z.string().min(1) });
export const mfaActivateInput = z.strictObject({ code: z.string().regex(/^\d{6}$/) });
export const mfaDisableInput = z.strictObject({ currentPassword: z.string().min(1), code: z.string().min(6).max(32) });
