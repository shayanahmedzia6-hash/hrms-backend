import { z } from 'zod';
import { objectId } from '../organization/organization.dto.js';

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour HH:mm time');

export const createShiftInput = z.strictObject({
  name: z.string().trim().min(2).max(100),
  startTimeLocal: hhmm,
  endTimeLocal: hhmm,
  timezone: z.string().trim().min(3).max(80).refine((value) => {
    try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; }
    catch { return false; }
  }, 'Unknown IANA timezone'),
  graceMinutes: z.number().int().min(0).max(180),
});

export const assignShiftInput = z.strictObject({ shiftTemplateId: objectId.nullable() });
