# Multi-Teacher Migration Roadmap

This document tracks the transition of **Lesson Manager (Studio Hub)** from a single-studio tool into a multi-tenant platform supporting **independent music teachers**, each running their own separate studio, schedule, branding, and finances (using their own **GoCardless** account and/or recording **BACS / Cash** payments).

---

## 1. Product Model & Core Decisions

1. **Tenant Model — Independent Teachers:** Every teacher operates as an independent business with strict data privacy, separate teaching locations and hourly rates, independent academic-year availability, their own student file attachments, and their own branded customer statements and emails.
2. **Payments Model — Own GoCardless + BACS / Cash:**
   - Teachers are encouraged to connect **their own GoCardless account** for automated Direct Debit reconciliation and nightly Pay-As-You-Go (PAYG) charging.
   - Teachers can also manually record **BACS, Cash, or other direct payments** against any customer account—either instead of GoCardless or alongside it (for example, a Direct Debit customer making a one-off BACS catch-up payment).

---

## 2. Migration Timeline & Current Progress

```mermaid
flowchart LR
    P1["✅ Phase 1<br/>Database Multi-Tenancy<br/>& RLS Privacy"] --> P2["✅ Phase 2<br/>Per-Teacher Branding<br/>& Email Identity"]
    P2 --> P3["✅ Phase 3<br/>Admin Teacher<br/>Onboarding"]
    P3 --> HERE(["📍 CURRENT POSITION<br/>(~55-60% Complete)"])
    HERE --> P4["⬜ Phase 4<br/>Studio Setup, Passwords<br/>& Day-to-Day Controls"]
    P4 --> P5["⬜ Phase 5<br/>Independent Calendar<br/>& Availability"]
    P5 --> P6["⬜ Phase 6<br/>Per-Teacher File Storage<br/>& Shared AI/Email"]
    P6 --> P7["⬜ Phase 7<br/>BACS/Cash Payments &<br/>Per-Teacher GoCardless"]
```

---

## 3. Completed Phases (Phases 1–3)

### ✅ Phase 1 — Database Multi-Tenancy & Data Privacy
- Created `public.teachers` and `public.teacher_settings`.
- Added `teacher_id` (`DEFAULT current_teacher_id()`) across all 10 tenant tables (`customers`, `pupils`, `lessons`, `locations`, `billing_rates`, `attendance_rules`, `mandates`, `payments`, `unavailable_periods`, `teacher_settings`).
- Enforced Row-Level Security (`teacher_id = current_teacher_id()`) on all tenant tables and `security_invoker = true` on `public.customer_balances`.
- Added composite same-teacher foreign keys (`(teacher_id, ...)`) to prevent cross-teacher references, and updated `calculate_lesson_fee()` to resolve rules and rates per teacher.

### ✅ Phase 2 — Per-Teacher Branding & Email Identity
- Built `js/theme.js` and `customize.html` supporting custom Studio Display Name, 11 theme presets, colour/font overrides, personal banner emoji pools, and `reply_to_email`.
- Wired `logger.html` EmailJS dispatch to send lesson notes using each teacher's `studio_name` (`from_name`) and `reply_to_email`.

### ✅ Phase 3 — Admin Teacher Onboarding & Starter Seeding
- Built `admin-teachers.html` (linked conditionally from `menu.html` for active admins) and the `admin-create-teacher` Supabase Edge Function.
- Added `on_auth_user_created`, `trg_seed_new_teacher_defaults` (seeding starter `Studio`/`Online` locations, 3 attendance rules, and default theme settings), and `trg_guard_teacher_privileged_fields`.

---

## 4. Remaining Plan (Phases 4–7)

> **Prerequisite — Interface Tidy-Up First:** Before starting Phase 4, the navigation and page layouts are being streamlined per the **[UI Tidy-Up & Redesign Roadmap](UI_REDESIGN_ROADMAP.md)** so new Phase 4–7 settings (Locations, Hourly Rates, Attendance Rules, Passwords, and Payment Connections) slot cleanly into the unified **⚙️ Studio** area without adding menu clutter.

### ⬜ Phase 4 — Teacher Self-Setup, Passwords & Core Studio Controls *(Next Up)*
Unblocks a newly created independent teacher so they can configure their business and manage accounts without manual SQL edits.

- [ ] **4.1 Studio Setup Screen (`studio-setup.html` or tab in settings):**
  - Manage **Teaching Locations** (add, rename, or retire venues such as schools or home studio).
  - Manage **Hourly Billing Rates** per location with `effective_from` dates (fixes the current blocker where new teachers have 0 rates and all lessons calculate as `£0.00`).
  - Manage **Attendance & Cancellation Rules** (add/edit labels and toggle `bill = true/false`).
- [ ] **4.2 Password & Account Lifecycle:**
  - Add **"Change Password"** inside the app so new teachers can replace their temporary onboarding password.
  - Add **"Forgot Password?"** self-service email reset on `index.html`.
  - Upgrade `admin-teachers.html` (and add an admin update policy/function) so admins can **deactivate/reactivate** teachers (`is_active`) or trigger password resets.
- [ ] **4.3 Branded Statements & Day-to-Day Record Controls:**
  - Display the teacher's `studio_name` (`data-studio-name`) on printable statements in `statement.html`.
  - Allow teachers to **archive inactive pupils** (`is_active` on `pupils` so former students stop appearing in daily logging/plan tracking while preserving billing history) and **edit/delete a mistakenly logged lesson**.

---

### ⬜ Phase 5 — Independent "Not Teaching" Calendar
Decouples `availability.html` from the single hardcoded Google Apps Script and personal Google Calendar.

- [ ] **5.1 Native Database-First Availability:**
  - Update `availability.html` so creating, editing, and deleting `public.unavailable_periods` writes **directly to Supabase** by default. Every teacher's "Not Teaching" calendar, `plan-tracker.html`, and `logger.html` slot counter will work immediately with zero external setup.
- [ ] **5.2 Optional Google Calendar / iCal Sync:**
  - Keep the Google Calendar Apps Script bridge active as an **optional** integration when a teacher has a `calendar_api_secret` / bridge URL configured, rather than throwing an error when absent.
  - *(Optional enhancement)* Provide a read-only `.ics` calendar feed Edge Function so any teacher can subscribe to their studio unavailable dates / teaching slots in Apple Calendar, Google Calendar, or Outlook.

---

### ⬜ Phase 6 — Independent File Storage, Server-Side AI Notes & Email Scaling
Removes remaining links to the founder's personal Google Drive and client-exposed API keys.

- [ ] **6.1 Move Lesson Attachments to Supabase Storage:**
  - Create a `lesson-attachments` Supabase Storage bucket with path-based RLS (`<teacher_id>/<lesson_or_timestamp>_<filename>`), replacing the hardcoded Google Drive upload Apps Script in `logger.html` while keeping existing historical Google Drive links working seamlessly.
- [ ] **6.2 Server-Side Gemini Note Helper (Edge Function):**
  - Move the Gemini `generateContent` call in `logger.html` behind a lightweight authenticated Supabase Edge Function (`generate-lesson-note`) using a single server-side `GEMINI_API_KEY` secret. Every teacher gets AI-assisted next-lesson notes out of the box with no API key exposed in the browser.
- [ ] **6.3 Transactional Email Review:**
  - Continue using EmailJS (with per-teacher `from_name` and `reply_to`) in the short term; migrate to an Edge Function backed by Resend/Postmark with a verified studio domain once multi-teacher monthly email volume requires higher quotas and stronger deliverability.

---

### ⬜ Phase 7 — BACS / Cash Payments & Per-Teacher GoCardless
Enables every independent teacher to track balances accurately whether they collect Direct Debits via GoCardless, manual BACS/Cash payments, or a mix of both.

- [ ] **7.1 Manual BACS & Cash Payment Entry:**
  - Extend `public.payments` to support direct customer payments without requiring a GoCardless mandate:
    - Add `payment_method` (`'gocardless'`, `'bacs'`, `'cash'`, `'other'`) defaulting to `'gocardless'`.
    - Add a proper `customer_id uuid` FK → `public.customers(id)` (backfilled from `mandates.customer` for existing GoCardless rows) so manual payments link directly to a customer while `mandate` remains nullable.
  - Update `public.customer_balances` view and `statement.html` to include all valid payments linked via `customer_id` (or `mandates.customer`), showing the payment method (e.g. `Payment Received (BACS)`, `Payment Received (Cash)`, `Direct Debit`) on statements.
  - Add a **"Record BACS / Cash Payment"** modal/form (and ability to edit/void manual entries) on `billing.html` and `statement.html`.
- [ ] **7.2 Per-Teacher GoCardless Integration:**
  - Create a server-only `public.teacher_integrations` table (or Supabase Vault secret mapping, inaccessible to browser `SELECT` via RLS) storing each teacher's GoCardless access token, environment (`live` / `sandbox`), and last sync status/timestamp.
  - Build an authenticated Edge Function (`manage-gocardless-connection`) and UI card in Studio Settings allowing an independent teacher to connect, test, or disconnect their own GoCardless account—and see clear onboarding instructions encouraging GoCardless Direct Debit setup.
  - Change `customers_gocardless_id_key` from global `UNIQUE (gocardless_id)` to tenant-scoped `UNIQUE (teacher_id, gocardless_id)`.
  - Upgrade `sync_payments.py` to iterate over **all active teachers with a connected GoCardless integration**, isolating errors per teacher so one teacher's revoked/expired token never interrupts another teacher's nightly sync or PAYG billing sweep.
