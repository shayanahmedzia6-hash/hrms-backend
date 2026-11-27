import type { Request } from 'express';
import type { AccessScope } from '../../common/tenancy/tenant-scope.js';

export type Actor = {
  id: string;
  email: string;
  businessId: string | null;
  accountType: 'platform' | 'business';
};

export interface AuthenticatedRequest extends Request {
  actor: Actor;
  accessScope?: AccessScope;
}
