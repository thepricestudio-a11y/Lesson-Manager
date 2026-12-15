# Architecture Overview

This document describes the end-to-end architecture, multi-tenant security model, external integrations, and data flows of **Lesson Manager (Studio Hub)**.

---

## 1. Architectural Principles

1. **Zero-Build Static Frontend:** All user-facing screens are standalone HTML files hosted on GitHub Pages (`main` branch root). Shared client concerns—Supabase client setup, authentication guarding, and dynamic per-teacher theming—live in lightweight scripts under `js/`.
2. **Database-Enforced Multi-Tenancy:** Multi-teacher isolation is enforced in Supabase Postgres via Row-Level Security (RLS) policies anchored on `public.current_teacher_id()`, backed by composite foreign keys `(teacher_id, ...)` that prevent cross-tenant references.
3. **Server-Side Fee Integrity:** Lesson fees (`public.lessons.lesson_fee`) are never trusted from the client; they are computed automatically by the `calculate_lesson_fee()` `BEFORE INSERT OR UPDATE` trigger on `public.lessons` using `attendance_rules` and effective-dated `billing_rates`.
4. **Serverless Glue & Scheduled Batch Jobs:** Privileged or scheduled operations run outside the browser across three runtimes:
   - **Supabase Edge Functions** (`admin-create-teacher`) for privileged Supabase Auth admin operations.
   - **GitHub Actions** (`schedule.yml`, `supabasebackup.yaml`) for nightly GoCardless synchronisation, PAYG Direct Debit charging, and on-demand SQL dumps.
   - **Google Apps Script Web Apps & Triggers** for Google Drive file uploads, Google Calendar synchronisation, receipt OCR via Gemini, and nightly Google Sheets table snapshots.

---

## 2. System Components Inventory

| Layer | Component | Hosting / Runtime | Responsibility |
| :--- | :--- | :--- | :--- |
| **Frontend** | 13 `.html` pages + `js/*.js` | GitHub Pages (`https://thepricestudio-a11y.github.io/Lesson-Manager/`) | Teacher UI for lesson logging, customer/pupil management, billing, statements, plan tracking, calendar availability, receipts, branding, and teacher admin. |
| **Auth & DB** | Supabase (`rjlldqbqkmbgluoafapz`) | Supabase Managed Postgres 17 (`eu-central-1`) | Email/password authentication, 14 `public` tables, 2 `security_invoker` views, triggers, and RLS tenant isolation. |
| **Edge Function** | `admin-create-teacher` | Supabase Edge Functions (Deno) | Verifies caller is an active admin teacher and provisions new confirmed Auth users (triggering automatic teacher profile & defaults seeding). |
| **Payments Batch** | `sync_payments.py` (`schedule.yml`) | GitHub Actions (`ubuntu-latest`, Python 3.10) | Runs daily at `02:00 UTC` (or manually) to sync GoCardless customers, mandates, and payments, and initiate PAYG charges. |
| **DB Backup (SQL)** | `supabasebackup.yaml` | GitHub Actions (`ubuntu-latest`, `pg_dump`) | Manual workflow producing a full `supabase_backup.sql` artifact retained for 30 days. |
| **DB Backup (Sheets)** | Nightly Sheets Backup | Google Apps Script + Google Drive | Runs daily at `00:30 UTC` to snapshot 9 core Supabase tables into `LessonManager Backups` in Google Drive. |
| **Drive Upload Bridge** | Lesson File Upload Web App | Google Apps Script (`script.google.com`) | Accepts base64 lesson attachments from `logger.html`, stores them in Google Drive, and returns a shareable URL. |
| **Calendar Bridge** | Calendar Sync Web App | Google Apps Script (`script.google.com`) | Authenticated with `calendar_api_secret`; creates, updates, and deletes "Not Teaching" events in Google Calendar and syncs `public.unavailable_periods`. |
| **Receipt OCR Bridge** | `Expenses` Web App | Google Apps Script (`script.google.com`) | Lists available Gemini models, uploads receipt images/PDFs to Google Drive, and extracts structured expense metadata. |
| **Client APIs** | EmailJS & Google Gemini API | Browser `fetch` / SDK calls from `logger.html` | Drafts schedule-aware next-lesson notes (Gemini) and delivers lesson feedback & PAYG notifications (EmailJS). |

---

## 3. Multi-Tenant Security Model

```mermaid
flowchart LR
    JWT["Supabase Auth Session<br/>auth.uid()"] --> CTI["current_teacher_id()<br/>(Active row in public.teachers)"]
    JWT --> ICA["is_current_user_admin()<br/>(is_admin = true & is_active = true)"]
    CTI --> RLS["Tenant RLS Policies<br/>(teacher_id = current_teacher_id())"]
    ICA --> AdminUI["admin-teachers.html &<br/>admin-create-teacher Edge Function"]
    RLS --> Tables["11 Tenant-Scoped Tables &<br/>security_invoker Views"]
```

- **Tenant Resolution:** When a teacher signs in on `index.html`, Supabase issues a JWT where `auth.uid()` identifies their `auth.users` row. The SQL helper `public.current_teacher_id()` maps `auth.uid()` to `public.teachers.id` **only if `is_active = true`**. Deactivating a teacher (`is_active = false`) immediately revokes all RLS access to tenant tables without deleting historical records.
- **Default Column Populating:** Every tenant-scoped table (`lessons`, `pupils`, `customers`, `mandates`, `payments`, `billing_rates`, `attendance_rules`, `locations`, `unavailable_periods`, `receipts`) defines `DEFAULT current_teacher_id()` on its `teacher_id` column, allowing browser `INSERT` calls to omit `teacher_id` safely while satisfying RLS `WITH CHECK (teacher_id = current_teacher_id())`.
- **Cross-Tenant Referential Integrity:** Composite foreign keys (such as `lessons_same_teacher_pupil_fk` on `(teacher_id, pupil_id)`) ensure a lesson or pupil cannot reference a customer, location, or attendance rule belonging to another teacher.
- **Privilege Escalation Prevention:** `public.teachers` allows authenticated users to `UPDATE` their own row, while the `trg_guard_teacher_privileged_fields` trigger blocks non-admin users from altering `is_admin`, `is_active`, or `auth_user_id`.
- **Automatic RLS Enforcement:** A DDL event trigger (`rls_auto_enable`) automatically runs `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` on any newly created table in `public`.

---

## 4. Key End-to-End Data Flows

### 4.1 Lesson Logging, Attachment Upload, AI Note & Email Delivery

```mermaid
sequenceDiagram
    actor Teacher
    participant Logger as logger.html
    participant Gemini as Gemini API
    participant GAS as Drive Upload Apps Script
    participant SB as Supabase Postgres
    participant EmailJS as EmailJS

    Teacher->>Logger: Select Pupil (or click Current/Next Slot Quick-Pick)
    Logger->>SB: Fetch pupil lessons, customer_balances & unavailable_periods
    Logger->>Gemini: Prompt for 1-2 sentence next-lesson & unavailability note
    Gemini-->>Logger: Suggested note (or local deterministic fallback on error)
    Teacher->>Logger: Enter attendance, duration, notes, feedback, attachment & PAYG flag
    opt File attached & pupil present
        Logger->>GAS: POST base64 file payload
        GAS-->>Logger: Google Drive shareable file URL
    end
    Logger->>SB: INSERT into public.lessons
    Note over SB: set_lesson_fee_before_insert trigger<br/>computes lesson_fee from attendance_rules + billing_rates
    SB-->>Logger: Inserted lesson row (including computed lesson_fee)
    opt Feedback/attachment present or PAYG flagged
        Logger->>SB: Read studio_name, reply_to_email (& customer email if PAYG)
        Logger->>EmailJS: Send recap / PAYG notification email(s)
    end
```

### 4.2 Nightly GoCardless Sync & PAYG Direct Debit Sweep

```mermaid
sequenceDiagram
    participant Cron as GitHub Actions (02:00 UTC)
    participant Script as sync_payments.py
    participant GC as GoCardless Live API
    participant SB as Supabase Postgres (Service Role)

    Cron->>Script: Start workflow (schedule or workflow_dispatch)
    Script->>SB: Resolve active teacher_id for TEACHER_EMAIL
    Script->>GC: List all customers
    Script->>SB: Match by gocardless_id -> email -> unique full name & upsert gocardless_id
    Script->>GC: List all mandates
    Script->>SB: Upsert mandates linked to Supabase customer UUID
    Script->>GC: List payments (charge_date >= 2026-08-01)
    Script->>SB: Upsert payments (converting pence to GBP)
    Script->>SB: Query lessons WHERE payg = true AND payg_status IS NULL
    loop Each unprocessed PAYG lesson
        alt Active mandate exists & lesson_fee > 0
            Script->>GC: Create GBP payment (Idempotency-Key: lesson-payg-{id})
            GC-->>Script: Created payment.id
            Script->>SB: UPDATE lessons SET payg_status='Requested', payg_id=payment.id
        else Missing customer, mandate, or zero fee / API error
            Script->>SB: UPDATE lessons SET payg_status='Error: ...'
        end
    end
```

### 4.3 Teacher Onboarding Flow

```mermaid
sequenceDiagram
    actor Admin as Admin Teacher
    participant UI as admin-teachers.html
    participant EF as Edge Function: admin-create-teacher
    participant Auth as Supabase Auth
    participant DB as Supabase Postgres Triggers

    Admin->>UI: Submit email, display_name, optional password
    UI->>EF: POST /functions/v1/admin-create-teacher (Bearer JWT)
    EF->>Auth: Verify caller JWT
    EF->>DB: Confirm caller is_active = true AND is_admin = true
    EF->>Auth: auth.admin.createUser(email, password, email_confirm=true)
    Auth->>DB: AFTER INSERT on auth.users -> handle_new_auth_user()
    DB->>DB: INSERT into public.teachers
    DB->>DB: AFTER INSERT on public.teachers -> seed_new_teacher_defaults()
    Note over DB: Seeds locations (Studio, Online),<br/>3 attendance_rules, and 9 default theme settings
    EF-->>UI: Return teacher profile + generated temporary password (if auto-generated)
```

---

## 5. Notable Architectural Constraints & Observations

Keep these current system characteristics in mind during maintenance and feature work:

1. **Single-Teacher Scope in `sync_payments.py`:** While the database and frontend are fully multi-tenant, `sync_payments.py` currently syncs a single GoCardless merchant account against a single `TEACHER_EMAIL` (defaulting to the primary studio account if `TEACHER_EMAIL` is not overridden in environment variables). Supporting GoCardless across multiple independent teachers will require per-teacher GoCardless tokens and iterating across configured teachers.
2. **Nightly Google Sheets Backup Table Coverage:** The `00:30 UTC` Google Drive spreadsheet backup currently exports 9 tables (`lessons`, `payments`, `mandates`, `customers`, `pupils`, `billing_rates`, `attendance_rules`, `locations`, `receipts`). Newer multi-tenant/calendar tables (`teachers`, `teacher_settings`, `app_settings`, `unavailable_periods`) are covered by the manual `pg_dump` workflow (`supabasebackup.yaml`) rather than the Sheets snapshot.
3. **Unlinked Pages (`receipts.html` and `students.html`):** `receipts.html` is functional via direct URL (`/receipts.html`) but does not yet have a navigation button on `menu.html`. `students.html` is currently a placeholder ("Directory coming soon.").
4. **`bouncer.js` `logout()` Helper Case:** `js/bouncer.js` defines a global `logout()` function calling `window.supabaseClient.auth.signout()` (lowercase `o`), whereas the Supabase JS v2 method is `signOut()`. `menu.html` calls `window.supabaseClient.auth.signOut()` inline directly so logout from the menu works as expected, but pages should not call `bouncer.js`'s `logout()` without fixing the casing first.
5. **Client-Accessible Integration Secrets in `teacher_settings`:** `gemini_api_key` and `calendar_api_secret` are stored in `public.teacher_settings` so the logged-in teacher's browser can read them under RLS (`teacher_id = current_teacher_id()`) when calling Gemini (`logger.html`) and the Calendar Apps Script (`availability.html`). `public.app_settings` is locked down via `app_settings_no_direct_access` (`USING (false)`).
