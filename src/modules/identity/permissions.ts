export const PERMISSIONS = [
  'business.read', 'branches.read', 'branches.manage',
  'users.read', 'users.invite', 'roles.read', 'roles.manage', 'grants.manage',
  'organization.read', 'organization.manage',
  'attendance.read', 'attendance.manage',
  'requests.read', 'requests.approve',
  'payroll.read', 'payroll.manage',
  'finance.read', 'finance.manage',
  'reports.read', 'settings.manage', 'self.read',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const SYSTEM_ROLES: Record<string, readonly Permission[]> = {
  'Business Admin': PERMISSIONS,
  'Branch Manager': ['branches.read', 'organization.read', 'attendance.read', 'requests.read', 'requests.approve', 'reports.read', 'self.read'],
  'HR Manager': ['branches.read', 'organization.read', 'organization.manage', 'attendance.read', 'attendance.manage', 'requests.read', 'requests.approve', 'payroll.read', 'self.read'],
  'Team Lead': ['self.read'], // Team-level data access needs the phase 2 reporting tree.
  Employee: ['self.read'],
};
