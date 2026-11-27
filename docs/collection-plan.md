# MongoDB Collection Inventory

This is the **planned logical inventory**, not a claim that every collection has been implemented. The first sprint includes only the schemas present in `src/modules`. During module development, we may embed small one-to-one data inside parent documents if that simplifies queries without sacrificing history. The application uses **one Atlas database**; tenant-owned documents must include `businessId` and branch-owned documents must include `branchId`.

## 1. SaaS and business configuration (12 logical collections)

`platform_settings`, `subscription_plans`, `businesses`, `branches`, `tenant_subscriptions`, `subscription_invoices`, `subscription_payments`, `tenant_settings`, `tenant_feature_flags`, `tenant_usage_snapshots`, `platform_audit_events`, `branch_archive_snapshots`.

**Important:** `subscription_invoices` are bills charged *by our SaaS platform* to its business customers. They are not sales invoices in that customer's own general ledger.

## 2. Authentication / RBAC / security (14)

`users`, `roles`, `permissions`, `role_permissions`, `scoped_access_grants`, `auth_sessions`, `login_attempts`, `password_reset_tokens`, `invitations`, `mfa_methods`, `mfa_recovery_codes`, `access_requests`, `security_events`, `email_verification_tokens`.

Grant scope is business or branch. An HR job designation is not an authorization role. Platform superadmins are outside tenant membership and must use separate protected platform APIs.

**Phase 1 physical collections:** `users`, `roles`, `role_permissions`, `scoped_access_grants`, `auth_sessions`, `user_invitations`, `auth_login_attempts`. TOTP secrets and hashed recovery codes are fields inside `users`; planned separate `mfa_methods` and `mfa_recovery_codes` are not currently created. All other security collections listed above are planned and not yet present. Invite token plaintext is returned once and never stored.

## 3. Organization and employee identity (18)

`departments`, `department_branch_links`, `designations`, `job_grades`, `teams`, `employees`, `employee_assignments`, `employee_department_assignments`, `reporting_relations`, `employment_contracts`, `emergency_contacts`, `qualifications`, `previous_experience`, `employment_history`, `dependents`, `employee_bank_accounts`, `employee_insurance`, `employee_documents`.

Each employee belongs to exactly one business and one current primary branch; transfers append history. A primary department is mandatory. Optional secondary departments never replace the primary department rule.

## 4. Shifts, attendance, biometric devices (18)

`shift_templates`, `shift_assignments`, `shift_rotations`, `attendance_policies`, `attendance_overrides`, `holiday_calendars`, `holidays`, `calendar_assignments`, `biometric_devices`, `device_employee_mappings`, `device_sync_runs`, `raw_punch_events`, `punch_quarantine`, `attendance_sessions`, `daily_attendance`, `attendance_adjustments`, `attendance_period_locks`, `attendance_anomalies`.

Raw punches are immutable and idempotently imported from vendors. Daily attendance is computed and can be recalculated after approved corrections. Grace (flexi) works at employee or department scope, and only after the grace threshold is an employee late.

## 5. Leave and request workflows (15)

`requests`, `request_type_settings`, `approval_workflows`, `approval_decisions`, `approval_delegations`, `leave_types`, `leave_policies`, `leave_entitlement_assignments`, `leave_balance_ledger`, `leave_requests`, `wfh_requests`, `overtime_requests`, `comp_off_ledger`, `attendance_correction_requests`, `attendance_waiver_requests`.

Approval decisions never silently alter balance before approval. Leave, WFH, waive and correction are separate workflow types under common request tracking.

## 6. Payroll, loans, taxes, remittances (20)

`pay_components`, `salary_packages`, `salary_revisions`, `payroll_policies`, `payroll_periods`, `payroll_runs`, `payroll_line_items`, `payroll_adjustments`, `payslips`, `salary_payments`, `payroll_payment_allocations`, `bank_export_batches`, `employee_loans`, `loan_installments`, `tax_rules`, `country_payroll_packs`, `remittance_instructions`, `remittance_transactions`, `statutory_remittances`, `remittance_policies`.

Close at month-end, then lock finalized records. Payroll accounting is posted to GL through source-linked idempotent journals. Currency amounts use Decimal128; never JavaScript float for money calculations.

## 7. Business finance and general ledger (candidate logical collections)

`chart_of_accounts`, `journal_entries`, `journal_lines`, `account_mappings`, `finance_settings`, `fiscal_periods`, `cost_centers`, `customers`, `vendors`, `sales_invoices`, `credit_notes`, `receipts`, `vendor_bills`, `supplier_payments`, `vendor_advances`, `bank_transfers`, `owner_transactions`, `customer_refunds`, `credit_applications`, `expense_templates`, `expenses`, `expense_claims`, `business_bank_accounts`, `bank_transactions`, `bank_reconciliations`, `fixed_assets`, `asset_depreciation_runs`, `budgets`, `exchange_rates`, `tax_codes`, `tax_returns`, `financial_closing_runs`, `document_sequences`.

The Venova finance code is the reference, not a copy-paste target. Source account mappings for hall/service/catering/booking must be adapted to HRMS payroll and general expenses. Opening balances are posted journals, not editable balance rows. Journals are immutable, reversals correct errors, and period locking is mandatory. Posting lines carry cost-center and branch attribution under one tenant-level chart of accounts.

## 8. Documents, notifications, policy and operations

`file_metadata` (in `hrms-files`), plus planned `notification_templates`, `notification_deliveries`, `device_push_subscriptions`, `employee_policies`, `policy_acknowledgements`, `employee_warnings`, `audit_events`, `background_jobs`, `integration_settings`, `integration_sync_logs`.

The precise final set is deliberately not asserted yet: duplicates can be embedded/reused, and requirements such as benefits, appraisals, onboarding/offboarding, recruitment and assets will be specified as feature modules before physical collections are created. Do not instantiate hundreds of empty collections on startup.

## Demo isolation

| Business ID | Name | Currency | Branches | Sample employees |
| --- | --- | --- | --- | --- |
| `T-A` | Aster Digital Pvt Ltd | PKR | `BR-A-01` Karachi, `BR-A-02` Lahore | `E-A-001` Ayesha, `E-A-002` Bilal, `E-A-003` Zain, `E-A-004` Noor |
| `T-B` | Riviera Retail LLC | AED | `BR-B-01` Dubai, `BR-B-02` Sharjah | `E-B-001` Mariam, `E-B-002` Omar, `E-B-003` Sara, `E-B-004` Yousuf |

These IDs describe test fixtures. Never seed a production database automatically with fictional demo businesses.
