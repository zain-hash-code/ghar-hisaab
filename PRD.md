# Product Requirements Document
## Home Construction Expense Tracker

| Field | Value |
|---|---|
| Version | 1.0 |
| Date | 20 October 2026 |
| Status | Draft for review |
| Owner | Abdullah Iftikhar |
| Deployment | Local only, single laptop, no cloud |

---

## 1. Overview

A personal desktop web application for tracking every rupee spent on constructing a house in Bahawalpur, Pakistan. The owner funds the project and hands cash to his brother, who manages day-to-day purchases and labour on site. The brother reports spending verbally or via WhatsApp; the owner logs everything himself.

The product is a single-user, local-first ledger and dashboard. It replaces notebooks, WhatsApp scrollback and mental arithmetic with one source of truth that answers, at any moment:

- How much money have I handed over?
- How much has been spent, on what, and at which stage?
- How much cash should my brother be holding right now?
- What do I still owe vendors and contractors?
- Am I on budget, and what will the house finally cost?

---

## 2. Background and Context

### 2.1 How construction money flows in this scenario

- The owner withdraws or transfers money to the brother in lumps (cash, JazzCash, Easypaisa, bank transfer).
- The brother pays suppliers, contractors (thekedar) and daily labour (mistri, mazdoor), mostly in cash.
- Many purchases run on credit (udhaar) and are settled later, sometimes in parts.
- Receipts (parchi) are handwritten slips, often photographed and sent on WhatsApp.
- Work proceeds in recognisable stages: foundation, grey structure, plaster, electrical and plumbing rough-in, flooring, woodwork, paint, finishing.
- Material leakage (bricks, cement, sariya) and labour overcounting are common and hard to detect without records.

### 2.2 Problems with the current approach

- No running balance of cash in the brother's hands.
- No per-stage or per-category view, so overspending is only discovered at the end.
- Credit balances with suppliers are tracked in memory or on slips and get lost.
- Receipts are scattered across WhatsApp chats.
- Contractor installments are not tracked against the agreed amount.

---

## 3. Goals and Non-Goals

### 3.1 Goals

1. Record every fund handover and every expense with enough detail to analyse later.
2. Show the expected cash balance with the brother at all times and support periodic reconciliation.
3. Track budgets by construction stage and expense category, with clear over/under signals.
4. Track contractor agreements, vendor credit and all pending payments.
5. Provide a dashboard that answers the key questions without navigation.
6. Keep all data on the owner's laptop, with simple backup and restore.
7. Be fast enough that logging a week of entries takes under ten minutes.

### 3.2 Non-Goals

- Multi-user access, roles, approvals or sharing. The brother will not use the app.
- Cloud hosting, accounts, sync across devices or mobile apps.
- Bank, JazzCash or Easypaisa integration.
- Accounting features such as double-entry bookkeeping, tax or invoicing.
- Project scheduling, Gantt charts or task management.
- Real-time collaboration or notifications outside the app.

---

## 4. Users

### 4.1 Primary user: the Owner

- Funds the construction and wants full financial visibility.
- Comfortable with English interfaces and spreadsheets.
- Uses a Windows laptop; opens the app in a browser.
- Logs entries in batches, typically evenings or weekends, after talking to the brother or reviewing WhatsApp photos.
- Checks the dashboard frequently, sometimes daily.

### 4.2 Indirect party: the Brother

- Does not use the app.
- Supplies information: amounts spent, receipts, cash in hand, labour counts.
- The app models him as the holder of the cash float.

---

## 5. User Stories

### Funds and balance
- As the owner, I want to log each amount I give my brother so that the total given is always accurate.
- As the owner, I want to see how much cash my brother should currently hold so I can compare it with what he reports.
- As the owner, I want to record what he says he actually has, see the difference, and explain or adjust it.

### Expenses
- As the owner, I want to log an expense with date, amount, category, stage, vendor, quantity, unit price and a note.
- As the owner, I want to attach a receipt photo to an expense.
- As the owner, I want to mark an expense as paid, partially paid or on credit so I know what is still owed.
- As the owner, I want to backdate entries and duplicate the last entry so batch logging is fast.
- As the owner, I want to drop receipt photos into an inbox and link them to entries later.

### Budgets and stages
- As the owner, I want to define stages and set a budget per stage and per category.
- As the owner, I want to see spent versus budget per stage and be warned when I am close to or over budget.
- As the owner, I want a projection of the final cost based on spend so far.

### Contractors and vendors
- As the owner, I want to record a contractor agreement with scope and agreed amount, and log installments against it.
- As the owner, I want to see every vendor with total purchased and total owed.
- As the owner, I want one screen listing all pending payments, oldest first.

### Labour and materials
- As the owner, I want to log daily or weekly labour counts and rates and get the total cost automatically.
- As the owner, I want to track purchased, used and on-site quantity for key materials.

### Reporting
- As the owner, I want monthly and stage-wise summaries I can export to Excel and PDF.
- As the owner, I want to search and filter all entries by date, category, stage, vendor or text.

### Safety
- As the owner, I want one-click backup of all data and photos to a folder or external drive.
- As the owner, I want to restore from a backup.
- As the owner, I want deleted or edited entries to be recoverable.

---

## 6. Functional Requirements

Requirement IDs use the prefix of the module. Priority: P0 = must have for first release, P1 = second release, P2 = later.

### 6.1 Dashboard (DASH)

The dashboard is the home screen.

| ID | Requirement | Priority |
|---|---|---|
| DASH-01 | Show four headline figures: total given, total spent, cash with brother, total outstanding payables. | P0 |
| DASH-02 | Show overall spent vs total budget as a progress bar with percentage and remaining amount. | P0 |
| DASH-03 | Show per-stage bars with budget, spent, remaining. Colour amber at 80% of budget, red above 100%. | P0 |
| DASH-04 | Highlight the current stage and days elapsed in it. | P1 |
| DASH-05 | Monthly spend bar chart across the project. | P0 |
| DASH-06 | Cumulative spend line against cumulative budget. | P1 |
| DASH-07 | Projected final cost: spent to date plus remaining budget of incomplete stages, and an alternative based on burn rate. | P1 |
| DASH-08 | Category breakdown chart (materials, labour, contractor, fees, transport, misc). | P0 |
| DASH-09 | Top five vendors by total paid. | P1 |
| DASH-10 | Top five material line items by cost with quantity. | P1 |
| DASH-11 | Needs-attention panel: pending payments oldest first, over-budget stages or categories, last reconciliation date and gap, nudge if no reconciliation in 14 days, upcoming contractor installments. | P0 |
| DASH-12 | Recent activity: last ten entries across funds and expenses, with a button to add new. | P0 |
| DASH-13 | Global filter by date range and stage that applies to all dashboard widgets. | P1 |
| DASH-14 | Two-column laptop layout: headline figures across the top, charts and progress on the left, attention list and recent activity on the right. | P0 |

### 6.2 Funds Ledger (FUND)

Records money handed from the owner to the brother.

| ID | Requirement | Priority |
|---|---|---|
| FUND-01 | Create a fund entry with date, amount (PKR), method (Cash, JazzCash, Easypaisa, Bank Transfer, Other), note. | P0 |
| FUND-02 | Edit and soft-delete fund entries. | P0 |
| FUND-03 | List all fund entries with running cumulative total. | P0 |
| FUND-04 | Filter by date range and method. | P1 |

### 6.3 Expenses (EXP)

| ID | Requirement | Priority |
|---|---|---|
| EXP-01 | Create an expense with date, amount, category, sub-category (optional), stage, vendor (optional), description, note. | P0 |
| EXP-02 | Optional quantity, unit (bag, ft, kg, truck, piece, day, etc.) and unit price. Amount auto-calculated as quantity x unit price when both are present, editable afterwards. | P0 |
| EXP-03 | Payment status: Paid, Partial, Credit. For Partial, record amount paid; remaining is computed. For Credit, paid is zero. | P0 |
| EXP-04 | Record subsequent payments against a Partial or Credit expense until settled. Each payment has date, amount, method, note. | P0 |
| EXP-05 | Attach one or more receipt photos. | P0 |
| EXP-06 | Backdating allowed; date defaults to last used date during a batch session. | P0 |
| EXP-07 | "Duplicate last entry" pre-fills a new form from the previous entry. | P0 |
| EXP-08 | Edit and soft-delete with history. | P0 |
| EXP-09 | List view with sort, column filters and totals for the filtered set. | P0 |
| EXP-10 | Paid-by field: Brother (default) or Owner directly. Only Brother-paid expenses reduce the brother's cash balance. | P0 |

### 6.4 Categories and Stages (CAT)

| ID | Requirement | Priority |
|---|---|---|
| CAT-01 | Default categories: Materials, Labour, Contractor, Government Fees, Transport, Equipment Rental, Utilities, Miscellaneous. | P0 |
| CAT-02 | Default material sub-categories: Cement, Bricks, Sariya (steel), Sand, Crush, Wood, Tiles, Marble, Paint, Electrical, Plumbing, Sanitary, Doors and Windows, Glass, Hardware, Other. | P0 |
| CAT-03 | User can add, rename, reorder and archive categories and sub-categories. | P1 |
| CAT-04 | Default stages in order: Site Preparation, Foundation, Grey Structure, Roof Slab, Plaster, Electrical and Plumbing Rough-in, Flooring, Woodwork, Paint, Finishing, Exterior and Boundary. | P0 |
| CAT-05 | User can add, rename, reorder, set start and end dates, and mark a stage as Not Started, In Progress or Complete. | P0 |

### 6.5 Budgets (BUD)

| ID | Requirement | Priority |
|---|---|---|
| BUD-01 | Set a total project budget. | P0 |
| BUD-02 | Set a budget per stage. Sum of stage budgets shown against total with a warning if they differ. | P0 |
| BUD-03 | Set a budget per category, optionally per stage and category. | P1 |
| BUD-04 | Budget vs actual view with variance in PKR and percent. | P0 |
| BUD-05 | Budget revisions keep history with date and reason. | P2 |

### 6.6 Reconciliation (REC)

| ID | Requirement | Priority |
|---|---|---|
| REC-01 | Expected balance = sum of funds given minus sum of brother-paid expense payments minus prior adjustments. | P0 |
| REC-02 | Create a reconciliation entry: date, reported cash in hand, optional note. App shows expected, reported and gap. | P0 |
| REC-03 | Resolve a gap by creating an adjustment with a reason (unrecorded expense, counting error, returned money, other). Adjustments appear in the ledger and are reversible. | P0 |
| REC-04 | Reconciliation history list with gap trend. | P1 |
| REC-05 | Dashboard nudge if the last reconciliation is older than a configurable number of days (default 14). | P1 |

### 6.7 Contractors (CON)

| ID | Requirement | Priority |
|---|---|---|
| CON-01 | Create a contractor with name, phone, trade (mason, electrician, plumber, carpenter, painter, tile, general thekedar, other). | P0 |
| CON-02 | Create an agreement per contractor: scope description, stage, pricing type (lump sum, per sq ft, per day, per unit), rate, estimated quantity, agreed total, start date, expected end date. | P0 |
| CON-03 | Log installments against an agreement. Each installment is also an expense in category Contractor. | P0 |
| CON-04 | Agreement view: agreed total, paid, remaining, percentage complete (manual), list of installments. | P0 |
| CON-05 | Planned installment schedule with due dates, shown in the attention panel when due. | P2 |

### 6.8 Vendors (VEN)

| ID | Requirement | Priority |
|---|---|---|
| VEN-01 | Vendor record: name, phone, location, what they supply, note. | P0 |
| VEN-02 | Vendors are created inline from the expense form or from a vendor page. | P0 |
| VEN-03 | Vendor detail: all expenses, total purchased, total paid, total owed, payment history. | P0 |
| VEN-04 | Vendor list sortable by total owed. | P0 |

### 6.9 Pending Payments (PAY)

| ID | Requirement | Priority |
|---|---|---|
| PAY-01 | Single list of all expenses with status Partial or Credit, showing vendor or contractor, remaining amount, original date, days outstanding. | P0 |
| PAY-02 | Record a payment directly from this list. | P0 |
| PAY-03 | Group by vendor with subtotal. | P1 |
| PAY-04 | Optional due date on credit expenses, with overdue flag. | P2 |

### 6.10 Labour (LAB)

| ID | Requirement | Priority |
|---|---|---|
| LAB-01 | Labour log entry: date or date range, stage, number of mistri, mistri daily rate, number of mazdoor, mazdoor daily rate, other labour lines, auto total. | P1 |
| LAB-02 | Each labour log creates or updates a linked expense in category Labour. | P1 |
| LAB-03 | Weekly and monthly labour summary: man-days and cost. | P1 |
| LAB-04 | Configurable default rates. | P1 |

### 6.11 Material Stock (STK)

| ID | Requirement | Priority |
|---|---|---|
| STK-01 | Tracked materials with unit: bricks (pcs), cement (bags), sariya (kg or ton), sand (truck or cft), crush (truck or cft), others as added. | P1 |
| STK-02 | Purchased quantity accumulates automatically from material expenses with quantity. | P1 |
| STK-03 | Usage entries: date, material, quantity used, stage, note. | P1 |
| STK-04 | On-site estimate = purchased minus used. Highlight when negative or unusually high. | P1 |
| STK-05 | Physical count entry to correct the on-site figure, with the difference recorded as wastage or discrepancy. | P2 |

### 6.12 Receipts (RCP)

| ID | Requirement | Priority |
|---|---|---|
| RCP-01 | Upload photos from the file system or by paste. Stored in a local receipts folder, referenced from the database. | P0 |
| RCP-02 | Receipt inbox: unlinked photos listed with thumbnails; link to an existing expense or create an expense from a photo. | P1 |
| RCP-03 | View full-size receipt from any expense. | P0 |
| RCP-04 | Multiple receipts per expense; one receipt may be linked to multiple expenses. | P1 |

### 6.13 Reports and Export (RPT)

| ID | Requirement | Priority |
|---|---|---|
| RPT-01 | Monthly summary: funds given, spent by category, spent by stage, closing balance, payables. | P1 |
| RPT-02 | Stage summary: budget, actual, variance, duration, top line items. | P1 |
| RPT-03 | Vendor statement: all transactions and payments for one vendor. | P1 |
| RPT-04 | Contractor statement per agreement. | P1 |
| RPT-05 | Full ledger export to Excel (xlsx) with one sheet per entity. | P1 |
| RPT-06 | PDF export of any report with project name and date. | P2 |

### 6.14 Search and Filters (SRCH)

| ID | Requirement | Priority |
|---|---|---|
| SRCH-01 | Global search box across expense descriptions, notes, vendor and contractor names. | P1 |
| SRCH-02 | Filters on every list: date range, category, sub-category, stage, vendor, payment status, amount range. | P0 |
| SRCH-03 | Saved filter presets. | P2 |

### 6.15 Backup and Restore (BAK)

| ID | Requirement | Priority |
|---|---|---|
| BAK-01 | One-click backup creates a timestamped zip of the database and receipts folder in a user-chosen location. | P0 |
| BAK-02 | Restore from a backup zip, with confirmation and an automatic backup of current data first. | P0 |
| BAK-03 | Reminder on dashboard if the last backup is older than 7 days. | P1 |
| BAK-04 | Optional automatic backup on app start to a configured folder. | P2 |

### 6.16 History and Audit (HIS)

| ID | Requirement | Priority |
|---|---|---|
| HIS-01 | Soft delete for all entries; deleted items viewable and restorable from a Trash view. | P0 |
| HIS-02 | Edit history per entry showing previous values and timestamps. | P1 |
| HIS-03 | Purge trash permanently after confirmation. | P2 |

### 6.17 Settings (SET)

| ID | Requirement | Priority |
|---|---|---|
| SET-01 | Project details: name, address, plot size, covered area, start date, target completion. | P0 |
| SET-02 | Manage categories, sub-categories, stages, units, payment methods. | P1 |
| SET-03 | Default labour rates, reconciliation reminder interval, backup folder. | P1 |
| SET-04 | Currency display: PKR with Pakistani grouping (1,25,000) and optional lakh/crore short form. | P0 |

---

## 7. Data Model

All amounts stored as integers in rupees (no paisa). Dates stored as ISO date strings. Every table has `id`, `created_at`, `updated_at`, `deleted_at` (nullable, for soft delete).

### Project
- name, address, plot_size, covered_area, start_date, target_end_date, total_budget

### Stage
- name, sort_order, status (not_started, in_progress, complete), start_date, end_date, budget

### Category
- name, sort_order, archived

### SubCategory
- category_id, name, sort_order, archived

### CategoryBudget
- category_id, stage_id (nullable), amount

### Fund
- date, amount, method, note

### Vendor
- name, phone, location, supplies, note

### Contractor
- name, phone, trade, note

### Agreement
- contractor_id, stage_id, scope, pricing_type, rate, estimated_quantity, agreed_total, start_date, expected_end_date, percent_complete

### Expense
- date, amount, category_id, sub_category_id (nullable), stage_id, vendor_id (nullable), agreement_id (nullable), description, note, quantity (nullable), unit (nullable), unit_price (nullable), paid_by (brother, owner), payment_status (paid, partial, credit), due_date (nullable)

### Payment
- expense_id, date, amount, method, note, paid_by

### Receipt
- file_path, original_name, uploaded_at, note

### ExpenseReceipt
- expense_id, receipt_id

### Reconciliation
- date, expected_balance, reported_balance, gap, note

### Adjustment
- reconciliation_id (nullable), date, amount (signed), reason, note

### LabourLog
- date_from, date_to, stage_id, expense_id, lines as JSON: [{ role, count, days, rate }], total

### Material
- name, unit, tracked

### MaterialUsage
- material_id, date, quantity, stage_id, note

### MaterialCount
- material_id, date, counted_quantity, note

### AuditLog
- entity, entity_id, action (create, update, delete, restore), before JSON, after JSON, timestamp

### Derived values (not stored)
- Expected brother balance = sum(Fund.amount) - sum(Payment.amount where paid_by = brother) - sum(Adjustment.amount)
- Expense remaining = Expense.amount - sum(Payment.amount for expense)
- Outstanding payables = sum of Expense remaining where remaining > 0
- Material on site = sum(purchased quantity from expenses) - sum(MaterialUsage.quantity), overridden by the latest MaterialCount

---

## 8. Non-Functional Requirements

| Area | Requirement |
|---|---|
| Platform | Windows 11 laptop. Runs locally in a modern browser (Chrome or Edge). |
| Deployment | No internet required after installation. No external services. |
| Performance | Dashboard loads in under 1 second with 10,000 entries. Entry save under 200 ms. |
| Data safety | All data in a single SQLite file plus a receipts folder. Backup is a copy of both. |
| Reliability | App must not lose data on unexpected shutdown; SQLite with WAL mode. |
| Usability | Keyboard-friendly forms, tab order, Enter to save, Esc to cancel. Optimised for 13 to 15 inch laptop screens. |
| Localisation | English UI. PKR currency formatting. Optional Roman Urdu labels for categories. |
| Security | No authentication required. Optional app-level PIN lock (P2). |
| Maintainability | Single codebase, TypeScript, schema migrations managed by the ORM. |

---

## 9. Technical Architecture

### 9.1 Stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js (App Router, TypeScript) | Single project for UI and server, runs with one command. |
| Database | SQLite via Prisma | Zero-config local file, easy backup, migrations built in. |
| UI | Tailwind CSS with shadcn/ui components | Fast to build, clean on laptop screens. |
| Charts | Recharts | Lightweight, fits React. |
| Forms | React Hook Form with Zod validation | Robust validation, fast batch entry. |
| Exports | exceljs for xlsx; print stylesheet or @react-pdf/renderer for PDF | Local, no services. |
| File storage | Local folder `data/receipts` | Simple, backup-friendly. |
| Packaging (later) | Tauri or Electron wrapper | Desktop icon, optional. |

### 9.2 Layout

```
/app              Next.js routes (dashboard, funds, expenses, ...)
/components       UI components
/lib              DB client, calculations, formatting
/prisma           schema and migrations
/data             app.db and receipts/   (git-ignored, backed up)
/scripts          backup and restore
```

### 9.3 Running

```
npm install
npm run dev       # opens http://localhost:3000
```

A `start.bat` on the desktop launches the server and opens the browser.

---

## 10. Information Architecture and Navigation

Left sidebar with these items in order:

1. Dashboard
2. Funds
3. Expenses
4. Pending Payments
5. Reconcile
6. Budgets and Stages
7. Contractors
8. Vendors
9. Labour
10. Materials
11. Receipts
12. Reports
13. Settings (includes Backup, Trash, Categories)

A persistent "+ Add" button in the header opens a quick menu: Fund, Expense, Payment, Reconciliation, Labour log.

### Key screens

- **Dashboard**: as specified in section 6.1.
- **Expense form**: single page, fields ordered for fast entry: date, category, sub-category, stage, vendor, description, quantity, unit, unit price, amount, payment status, paid amount, paid by, receipt, note. Buttons: Save, Save and New, Duplicate.
- **Expense list**: table with inline totals, filter bar, column chooser, export.
- **Reconcile**: shows expected balance, input for reported balance, gap, adjustment form, history.
- **Agreement detail**: agreed, paid, remaining, installments table, add installment.
- **Vendor detail**: summary cards and transaction table.

---

## 11. Release Plan

### Release 1: Core ledger (P0)
Dashboard (P0 widgets), Funds, Expenses with payments and receipts, Categories and Stages, Budget per stage, Reconciliation, Contractors and Agreements, Vendors, Pending Payments, Backup and Restore, Trash, Settings basics.

### Release 2: Analysis (P1)
Remaining dashboard widgets and filters, Category budgets, Labour, Material stock, Receipt inbox, Reports and Excel export, Global search, Edit history, Reminders.

### Release 3: Polish (P2)
PDF export, Budget revisions, Installment schedules, Due dates on credit, Physical material counts, Saved filters, Automatic backup, PIN lock, Desktop packaging.

---

## 12. Success Criteria

- Every rupee given to the brother and every expense since project start is recorded.
- Reconciliation gap is explained or adjusted within one week of each check.
- Owner can state current cash with brother, total spent, and total owed within five seconds of opening the app.
- No data loss over the life of the project; at least weekly backups taken.
- Batch logging a week of activity takes under ten minutes.

---

## 13. Assumptions

- A single project (one house). Multi-project support is not required but the schema does not prevent it.
- The owner logs all data; the brother's reports are taken at face value and verified via reconciliation.
- Amounts are whole rupees.
- The laptop is backed up externally by the owner using the app's backup feature.

## 14. Risks

| Risk | Mitigation |
|---|---|
| Laptop failure loses all data | Backup reminders, one-click backup to external drive, automatic backup option. |
| Owner stops logging consistently | Fast batch entry, duplicate last, dashboard nudges for stale data. |
| Reconciliation gaps accumulate unexplained | Gap trend on dashboard, mandatory reason on adjustments. |
| Scope creep into accounting software | Non-goals in section 3.2 are enforced in review. |

## 15. Open Questions

1. Should stage budgets be mandatory before expenses can be logged against a stage? Proposed: no, warn only.
2. Are owner-paid expenses (bypassing the brother) common enough to need their own ledger view? Proposed: a filter on the expense list is enough.
3. Is a PIN lock needed given the laptop is personal? Proposed: P2.

## 16. Glossary

| Term | Meaning |
|---|---|
| Thekedar | Contractor, usually paid per sq ft or lump sum for a scope of work. |
| Mistri | Skilled mason or tradesman, paid a daily rate. |
| Mazdoor | Unskilled labourer, paid a daily rate. |
| Udhaar | Credit; goods taken now, paid later. |
| Parchi | Handwritten receipt or slip from a supplier. |
| Sariya | Reinforcement steel bars. |
| Crush | Crushed stone aggregate. |
| Grey structure | Structural shell: foundation, columns, walls, roof, before finishing. |
| Lakh / Crore | 100,000 / 10,000,000 rupees. |
