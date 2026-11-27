# HRMS Backend

NestJS 12, TypeScript 6, MongoDB Atlas / Mongoose. Phase 2 adds department, employee, branch-transfer and shift-template APIs to the authentication and onboarding foundation. It is intentionally independent from the existing Venova production backend.

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env` (do **not** commit `.env`).
3. Set your Atlas URI in `MONGODB_URI`; set `MONGODB_DB_NAME=hrms`.
4. Generate two secrets with your own secure random generator:
   - `JWT_SECRET`: at least 32 random bytes, encoded as a string.
   - `MFA_ENCRYPTION_KEY`: 32 random bytes, represented by 64 hexadecimal characters.
5. Set `PLATFORM_ADMIN_EMAIL` and `PLATFORM_ADMIN_PASSWORD` (12+ characters) in `.env`.
6. `npm run build` then `npm run bootstrap:platform` **once** from a trusted machine. This creates the platform Super Admin; it refuses to overwrite an existing account. Immediately **remove `PLATFORM_ADMIN_PASSWORD` from `.env`**.
7. `npm run start:dev`
8. `GET http://localhost:4000/api/v1/health`

### Why Atlas only shows `users`

MongoDB does not show a collection until it has been created. The Super Admin bootstrap created `users`; NestJS importing a Mongoose model does not guarantee that every other empty collection will be materialized.

After configuring `.env`, run `npm run build` and `npm run db:init` to **create missing collections and indexes without inserting sample data**. This is idempotent and does not delete existing records or indexes. Refresh Atlas Data Explorer and select the database named in `MONGODB_DB_NAME` (usually `hrms_dev` in local development). You still must create a business and its branch via Platform to generate tenant records, then create departments/employees/shifts in Organization and Attendance. Future finance/payroll collections created by this script are schema foundations, not finished workflows.

The API requires a working transaction-capable MongoDB Atlas connection at startup. Configure your own environment-specific credentials; do not commit them. A development Atlas bootstrap has been carried out manually, but automated live Atlas integration tests and production deployment are still pending.

## Phase 1 API routes

All routes have the `/api/v1` prefix. Except for the explicitly public endpoints, every route requires an access JWT in `Authorization: Bearer <token>`; the global guard rejects unprotected routes by default.

| Route | Policy / operation |
| --- | --- |
| `POST /auth/login` | Public: `identifier` (email or employee code) and `password`; never asks the browser for account type or business code. Resolves exactly one active account, checks its tenant status, and returns either `{mfaRequired: true}` or the 15-minute access JWT with an HttpOnly refresh cookie. Optional `mfaCode` is submitted only for the second step. Ambiguous identifiers fail closed. |
| `POST /auth/refresh` | Public route with trusted browser Origin + rotating refresh cookie; 7-day refresh lifetime. |
| `POST /auth/logout` | Revokes refresh cookie and clears it. |
| `POST /auth/invitations/accept` | Public: accepts expiring single-use invite token and 12+ character chosen password. |
| `GET /auth/me` | Logged-in account and effective permission scopes. |
| `POST /auth/change-password` | Verifies current password, revokes prior access and sessions. |
| `POST /auth/logout-all` | Increments token version and revokes refresh sessions. |
| `GET /auth/mfa` | Returns two-step verification state. |
| `POST /auth/mfa/setup` | Requires current password; returns manual TOTP setup secret. |
| `POST /auth/mfa/activate` | Verifies six-digit code, enables MFA, rotates account version, returns recovery codes once. |
| `POST /auth/mfa/disable` | Requires current password and TOTP/recovery code; invalidates sessions. |
| `GET, POST /platform/businesses` | Platform Super Admin only; creation includes initial branches, limits, seeded roles and optional first admin invitation. |
| `GET, PATCH /platform/businesses/:id` | Platform Super Admin only; update subscription plan code, active status and branch limit. |
| `GET, POST /platform/businesses/:id/branches` | Platform Super Admin only; atomic branch-limit enforcement. |
| `POST /platform/businesses/:id/admin-invitations` | Platform Super Admin invites a first/additional Business Admin. |
| `GET /business/profile`, `GET, POST /business/branches` | Business permission checks, always business/branch filtered. |
| `GET, POST /business/roles`, `GET /business/permissions` | Business-wide role management; custom roles cannot escalate their creator's rights. |
| `GET /business/users`, `POST /business/invitations`, `POST /business/grants` | Business-wide admin rights required; target user/role/branch checked within tenant. |
| `GET /business/grants`, `PATCH /business/grants/:grantId/revoke` | List/revoke active grants; final active Business Admin is protected from revocation. |
| `GET, POST /business/organization/departments` | Business-scoped directory; creation requires business-wide `organization.manage`. |
| `GET, POST /business/organization/employees` | List/create employees with current branch and required primary department; branch access verified. Optional linked invited user is assigned their employee login code atomically. |
| `GET, PATCH /business/organization/employees/:id` | Read or update an employee inside verified branch scope. |
| `POST /business/organization/employees/:id/link-account` | Business-wide HR administrator links an already invited user with an active grant for the employee's branch. |
| `POST /business/organization/employees/:id/transfer` | Change branch/department atomically; records immutable transfer history. Source and destination branch access required; existing linked user must already have a target-branch grant. |
| `GET /business/organization/employees/:id/transfers` | Read recorded assignment history for an accessible employee. |
| `GET, POST /business/attendance/shifts` | Business shift templates with IANA timezone, start/end time and 0–180 grace minutes. Creation requires business-wide `attendance.manage`. |
| `PATCH /business/attendance/departments/:id/default-shift` | Set the department default template. Business-wide attendance permission required. |
| `PATCH /business/attendance/employees/:id/shift` | Override or clear one employee's shift. Branch-scoped attendance permission required. Changes are audited. |

`POST` responses that create invitations return the **one-time token only to the authorized caller**. Email/SMS delivery is not connected; the administrator must share the code securely. Production needs an approved delivery provider and audit pipeline.

The refresh cookie is valid for `/api/v1/auth` and uses `Secure` in production. A separate HttpOnly `hrms_signed_in` cookie scoped to `/` is only a navigation hint for Next.js `proxy.ts`; it is not proof of authentication. Every API request still requires verified JWT and, for business routes, permission/branch checks. The Next.js frontend proxies `/api/v1/*` to this service on the same browser origin, so access tokens stay in memory (never localStorage). Configure `FRONTEND_ORIGIN` to the exact frontend URL for cookie-origin checks.

## Directory map

```text
src/
  common/tenancy/       Shared tenant / branch query-scope policy
  health/               Public health endpoint
  modules/
    platform/           Businesses, branches, limits
    identity/           Users, roles, permissions, scoped grants
    organization/       Departments, employees
    attendance/         Shifts, immutable biometric punch events
    requests/           Leave, WFH, corrections, waivers
    payroll/            Payroll periods / runs
    finance/            Chart of accounts, immutable journal schemas
```

Feature folders hold schemas, controllers, services, DTOs and scoped tests for implemented features. No giant shared controller or model file.

## Critical rules

1. One MongoDB Atlas database, all tenant-owned rows carry `businessId`.
2. Business membership comes from verified authentication, **never** request JSON.
3. Employees belong to one business and one current primary branch; transfers preserve history.
4. A branch grant never permits reading another branch. Enforce in database filters, not only UI.
5. Each tenant owns one chart of accounts. Journals carry optional branch/cost-center dimensions.
6. Posted journals are immutable; corrections create reversals. Debit must equal credit, and postings must be idempotent.
7. Pay and money use Decimal128; date/time in UTC, with local timezone for schedules.
8. Archived branches keep references in posted financial records.
9. Production APIs must not be exposed until authentication, authorization, input validation and auditing are integrated.

## Implementation status

**Phase 2 foundation, not a finished HRMS.** Login, onboarding, RBAC, departments, employee records/transfer history and configurable shift templates/assignments are implemented. Attendance punch ingestion/calculations, leave approvals, full profiles, payroll calculation, finance posting, vendor SDK integrations, subscription charging and file uploads are **not** live. Automated Atlas-backed end-to-end tests, distributed rate limits and invitation email delivery are still needed before production.

See [docs/architecture.md](docs/architecture.md), [docs/collection-plan.md](docs/collection-plan.md) and [docs/roadmap.md](docs/roadmap.md).

## Checks

```bash
npm run build
npm test
npm run lint
```
