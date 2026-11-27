# Multi-Tenant HRMS Architecture

## Three repositories

```mermaid
flowchart TD
  User["Browser users"] --> Web["hrms-frontend / Next.js 16"]
  Web --> API["hrms-backend / NestJS 12"]
  API --> Mongo["Single MongoDB Atlas database"]
  API --> Files["hrms-files / NestJS 12"]
  Files --> Mongo
  Files --> Storage["Private object storage / TBD"]
  Devices["Biometric adapter worker / later"] --> API
```

Do not connect a biometric device straight to the browser. Offline device punches must be replayed and deduplicated server-side. Storage credentials, JWT secrets and Atlas URI are environment variables, never frontend config.

## Tenant and branch boundaries

```mermaid
flowchart TD
  SaaS["Platform superadmin"] --> BA["Business A / Aster"]
  SaaS --> BB["Business B / Riviera"]
  BA --> KA["Karachi branch"]
  BA --> LA["Lahore branch"]
  BB --> DU["Dubai branch"]
  BB --> SH["Sharjah branch"]
```

- Business is the tenant and legal entity. `businessId` is a strict isolation boundary.
- Branch is operational scope inside a business. A business admin may have tenant-wide rights; branch managers see their own branch only.
- An employee has one tenant and one active primary branch. A transfer preserves historical assignments. Departments are tenant-owned, while an employee has a required primary department and optionally secondary links.
- RBAC grants are `user → role → permission`, scoped either to the business or to selected branches. Backend checks and Mongo query filters both enforce this.
- Platform subscriptions and platform invoice records stay separate from each business's financial general ledger.

## Phase 1 authentication and onboarding

1. A trusted CLI initializes the single platform Super Admin from environment variables (never via a public bootstrap endpoint).
2. The platform admin signs in, creates a business with `branchLimit`, currency, timezone, plan code and optional initial branches. The transaction seeds system roles and may invite a Business Admin.
3. Invitees set their own passwords using one-time SHA-256-hashed invitation tokens. Email delivery is not configured: the authorized inviter must share the generated token through a secure channel.
4. Access JWT lasts 15 minutes; the opaque 7-day refresh cookie is HttpOnly, rotated per use, bound to a persisted session, and invalidated by tokenVersion on password changes / logout-all. Frontend stores access JWT in memory and proxies API calls through its own origin.
5. `AuthGuard` validates JWT **and** current user status, token version, membership and business status on every protected request. `PlatformGuard` protects platform-only controllers; `BusinessPermissionGuard` resolves effective permissions from active grants and assigns a business + branch scope. Every service query still requires a scoped MongoDB filter.
6. Default roles are Business Admin, Branch Manager, HR Manager, Team Lead, Employee. Branch Manager is restricted to one branch grant; team-specific employee visibility waits for the phase 2 reporting tree. Custom role creation and delegation cannot exceed the creator's permissions.
7. Optional TOTP (RFC 6238) encrypts the secret with AES-256-GCM using a separate deployment key; login enforces a 6-digit authenticator code or one-time hashed recovery code once enabled. MFA activation and deactivation revoke older access tokens via token version.

This is a working feature foundation, **not production certification**: password-reset email flows, distributed attack throttling, immutable admin/audit events, deployment key rotation, actual Atlas E2E tests and full subscription charging are future hardening work.

## Data ownership rule

`businesses` is a platform-level collection. Every tenant-owned collection, including `branches`, `users`, `employees`, `requests`, `payroll`, `chart_of_accounts`, `journal_entries` and `file_metadata`, has `businessId`. Records that belong to a branch additionally have `branchId`.

Never use an API request's `businessId` field as proof of ownership. Derive it from authenticated membership, and inject it into every MongoDB filter. A 403 guard is not enough if the underlying query is still unscoped.

## Accounting engine migration

The source is `venova_backend/src/modules/accounting/accounting.engine.js` plus `LedgerJournal` and `LedgerLine`. Venova already implements reversible double-entry posting and idempotency. It must be audited and adapted before porting: existing lines use JavaScript `Number`, and venue-specific fields such as `hallId`, `bookingId`, `category` cannot become core HRMS concepts. The new journal schemas use Decimal128 and provide `branchId` and `costCenterId` on posting lines.

```mermaid
flowchart TD
  Event["Approved payroll or finance event"] --> Policy["Validate period and mappings"]
  Policy --> Check["Check postingKey idempotency"]
  Check --> Journal["Create balanced immutable journal"]
  Journal --> Lines["Write debit / credit lines transactionally"]
  Lines --> Reports["GL / P&L / Balance Sheet reports"]
  Error["Correction"] --> Reversal["Reversal journal"] --> Reports
```

Journal accounts and ledger lines are only **schemas** at this stage. Posting engine implementation and the money-safe test suite are next milestones.

## Deployment boundary

- Frontend: Vercel, stateless Next.js.
- Backend: long-running NestJS host (provider not chosen) with scheduled/worker process for device sync and payroll processing.
- Files service: isolated NestJS service and private object storage (provider TBD). MongoDB contains metadata, not binary contents.
- Database: one Atlas DB, transaction-capable replica set, per-tenant indexes; no database-per-branch.
- Secrets go to deployment environment configuration. The three public repos contain examples only.
