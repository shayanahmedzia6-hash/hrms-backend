import { z } from 'zod';

const password = z.string().min(12).max(128);

export const loginInput = z.strictObject({
  // One sign-in form for platform and business users. The server resolves the account.
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
  mfaCode: z.string().min(6).max(32).optional(),
});

export const acceptInvitationInput = z.strictObject({ token: z.string().min(30), password });
export const changePasswordInput = z.strictObject({ currentPassword: z.string().min(1), newPassword: password });
export const mfaSetupInput = z.strictObject({ currentPassword: z.string().min(1) });
export const mfaActivateInput = z.strictObject({ code: z.string().regex(/^\d{6}$/) });
export const mfaDisableInput = z.strictObject({ currentPassword: z.string().min(1), code: z.string().min(6).max(32) });
