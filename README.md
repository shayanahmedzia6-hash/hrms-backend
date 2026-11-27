# HRMS Backend

NestJS 12, TypeScript 6, MongoDB Atlas / Mongoose. This service will own authentication, business isolation, branch RBAC and all HRMS rules. It is intentionally independent from the existing Venova production backend.

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env` (do **not** commit `.env`).
3. Set your Atlas URI in `MONGODB_URI`; set `MONGODB_DB_NAME=hrms`.
4. `npm run start:dev`
5. `GET http://localhost:4000/api/v1/health`

The API requires a working MongoDB Atlas connection at startup. No deployment, data migration or Atlas configuration has happened yet.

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

Feature folders hold their own schemas and will later hold controllers, services, DTOs and tests. No giant shared controller or model file. Actual business logic is developed module by module.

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

**This is the first architecture milestone, not a finished HRMS.** The schemas are an initial subset. Only the health HTTP endpoint is implemented; no tenant/employee/finance CRUD route can bypass RBAC because those routes have not been exposed yet.

See [docs/architecture.md](docs/architecture.md), [docs/collection-plan.md](docs/collection-plan.md) and [docs/roadmap.md](docs/roadmap.md).

## Checks

```bash
npm run build
npm test
npm run lint
```
