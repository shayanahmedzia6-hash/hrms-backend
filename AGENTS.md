# Working rules for the HRMS backend

- Use NestJS feature folders (`modules/<feature>`) with module, controller, service, DTO and schema files kept separate.
- MongoDB Atlas is one shared database. All tenant-owned queries and writes MUST be constrained by verified `businessId`; branch-scoped operations must additionally constrain `branchId`.
- Never derive permissions from user-supplied role or business IDs. Verify JWT, membership and role grant before querying.
- Separate platform SuperAdmin routes from business/branch endpoints; deny by default.
- Keep a single current primary branch and department per employee; preserve transfers, approvals and history.
- Finance journals balance (debit = credit), are immutable, idempotent and reversible. Use Decimal128 for money; no direct account balance editing.
- All payroll and attendance actions must be auditable. No guessed country tax rules and no universal biometric support claims without SDK verification.
- Prefer readable code and simple services; do not create superfluous generic abstractions or giant files.
- Add focused tests for each tenant isolation / payroll / posting rule. Run `npm run build` and `npm test`.
- Never commit `.env`, credentials, client data or binary uploads.
