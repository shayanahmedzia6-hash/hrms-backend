# Build Roadmap and Acceptance Gates

The architecture is stable enough for staged implementation, but screen requirements and policies can still evolve. Keep changes local to one feature module.

| Phase | Deliverable | Testable exit condition |
| --- | --- | --- |
| 0 | 3 repos, latest frameworks, Atlas config examples, theme tokens, base schemas | All builds and unit tests pass |
| 1 | Auth, optional TOTP MFA, manual invitations, RBAC, tenant bootstrap, branch limits | Implemented API/UI and unit rules; Atlas-backed isolation E2E and delivery/audit hardening still pending |
| 2 | Departments, employees, contracts, assignments, transfers, personal documents | One primary branch/department and full transfer history |
| 3 | Shifts, configurable grace periods, punches, device adapters | Same offline punch replayed twice is counted once |
| 4 | Leave/WFH/waivers/corrections and delegated approval workflows | Pending requests do not alter attendance or leave balance |
| 5 | Payroll packages, revisions, taxes, loans, remittances, period close | Locked month cannot be edited; payslip totals reconcile |
| 6 | Port Venova double-entry GL, account mappings, tenant finance flows | Every journal balances and duplicate posting does not recur |
| 7 | Employee self-service, notifications, dashboards, reports | RBAC both hides UI and blocks unauthorized API requests |
| 8 | Audit, exports, resilience, device coverage, security/load tests | No cross-tenant leaks, balanced historical books, recoverable job retries |

## Decisions not yet hard-coded

- Exact biometric models, supported SDKs and real-time/offline protocols: require sample devices and vendor documentation.
- Country statutory payroll calculation: requires authoritative country rules and legal review. Demo values are **not** tax laws.
- Cross-border remittance: salary splits, inward transfers, statutory remittances and reimbursement are distinct transaction types.
- Private file storage provider, virus scanning policy and retention period.
- Production host for long-running NestJS services and workers.

Do not implement speculative tax rates or claim universal support for all machine models. Preserve configurable extension points and test actual integrations.
