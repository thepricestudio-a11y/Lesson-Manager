# Database & Backend Reference

This document specifies the complete Supabase Postgres database schema, SQL views, server-side functions, triggers, Row-Level Security (RLS) policies, and Edge Functions for **Lesson Manager**.

---

## 1. Supabase Project Overview

| Property | Value |
| :--- | :--- |
| **Project Name** | `Lesson Manager` |
| **Project Reference** | `rjlldqbqkmbgluoafapz` |
| **Region** | `eu-central-1` |
| **Postgres Engine** | PostgreSQL 17 (`17.11`) |
| **Installed Extensions** | `plpgsql`, `pg_stat_statements`, `pgcrypto`, `supabase_vault`, `uuid-ossp` |
| **Storage Buckets** | None (binary lesson attachments are stored in Google Drive via an Apps Script bridge) |

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--o| TEACHERS : "auth_user_id"
    TEACHERS ||--o{ TEACHER_SETTINGS : "teacher_id"
    TEACHERS ||--o{ LOCATIONS : "teacher_id"
    TEACHERS ||--o{ BILLING_RATES : "teacher_id"
    TEACHERS ||--o{ ATTENDANCE_RULES : "teacher_id"
    TEACHERS ||--o{ CUSTOMERS : "teacher_id"
    TEACHERS ||--o{ PUPILS : "teacher_id"
    TEACHERS ||--o{ LESSONS : "teacher_id"
    TEACHERS ||--o{ MANDATES : "teacher_id"
    TEACHERS ||--o{ PAYMENTS : "teacher_id"
    TEACHERS ||--o{ UNAVAILABLE_PERIODS : "teacher_id"

    CUSTOMERS ||--o{ PUPILS : "(teacher_id, customer)"
    CUSTOMERS ||--o{ MANDATES : "customer"
    MANDATES ||--o{ PAYMENTS : "mandate"

    LOCATIONS ||--o{ BILLING_RATES : "location_id"
    LOCATIONS ||--o{ PUPILS : "(teacher_id, default_location_id)"
    LOCATIONS ||--o{ LESSONS : "(teacher_id, location_id)"

    PUPILS ||--o{ LESSONS : "(teacher_id, pupil_id)"
    ATTENDANCE_RULES ||--o{ LESSONS : "(teacher_id, attendance)"
```

---

## 3. Public Schema Tables

All 12 tables in `public` have **Row-Level Security (`RLS`) enabled**.

### 3.1 `public.teachers`
Stores one profile row per studio teacher linked to `auth.users`.

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | Primary key (`teacher_id` across all tenant tables). |
| `auth_user_id` | `uuid` | Yes | `NULL` | `UNIQUE`, FK → `auth.users(id)`. |
| `display_name` | `text` | No | — | Teacher / studio display name. |
| `email` | `text` | Yes | `NULL` | Teacher email address (also used by `sync_payments.py` lookup). |
| `is_active` | `boolean` | No | `true` | Controls access in `current_teacher_id()` and `is_current_user_admin()`. |
| `is_admin` | `boolean` | No | `false` | Grants access to `admin-teachers.html` and `admin-create-teacher`. |
| `created_at` | `timestamptz` | No | `now()` | Creation timestamp. |

### 3.2 `public.teacher_settings`
Per-teacher key/value store for studio branding, email identity, and client integration keys.

- **Primary Key:** `(teacher_id, key)`
- **Foreign Keys:** `teacher_id` → `public.teachers(id)`

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `teacher_id` | `uuid` | No | — | Owning teacher UUID. |
| `key` | `text` | No | — | Setting identifier (see keys table below). |
| `value` | `text` | No | — | String or JSON-encoded setting value. |
| `updated_at` | `timestamptz` | No | `now()` | Last update timestamp. |

**Recognised `teacher_settings` keys:**
- Branding & Theme: `studio_name`, `theme_primary`, `theme_secondary`, `theme_accent`, `theme_bg`, `theme_text`, `theme_font_heading`, `theme_font_body`, `theme_emojis` (JSON array string)
- Email Identity: `reply_to_email`
- Integrations: `gemini_api_key` (used by `logger.html`), `calendar_api_secret` (used by `availability.html`)

### 3.3 `public.app_settings`
Global key/value table inaccessible to `anon` and `authenticated` clients (accessible only via `service_role` / SQL Editor).

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `key` | `text` | No | — | Primary key (e.g., `calendar_api_secret`, `gemini_api_key`). |
| `value` | `text` | No | — | Setting value. |

### 3.4 `public.customers`
Parent or adult biller accounts associated with one or more pupils and GoCardless mandates.

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | Primary key. |
| `created_at` | `timestamptz` | Yes | `NULL` | Optional creation timestamp. |
| `email` | `text` | Yes | `NULL` | Primary matching key for GoCardless sync & PAYG emails. |
| `given_name` | `text` | Yes | `NULL` | First name. |
| `family_name` | `text` | Yes | `NULL` | Surname. |
| `company_name` | `text` | Yes | `NULL` | Populated from GoCardless if present. |
| `phone_number` | `text` | Yes | `NULL` | Contact telephone number. |
| `starting_balance` | `numeric` | Yes | `0.00` | Opening account balance (£; positive = owed, negative = credit). |
| `gocardless_id` | `text` | Yes | `NULL` | `UNIQUE` GoCardless customer ID (`CU...`). |
| `teacher_id` | `uuid` | No | `current_teacher_id()` | FK → `public.teachers(id)`. |

### 3.5 `public.pupils`
Individual music students linked to a customer account and normal weekly teaching slot.

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `pupil_id` | `smallint` | No | Identity | Primary key. |
| `pupil_name` | `text` | Yes | `NULL` | Student display name. |
| `email` | `text` | Yes | `NULL` | Lesson recap recipient email (defaults to parent email during onboarding). |
| `customer` | `uuid` | Yes | `NULL` | Composite FK `(teacher_id, customer)` → `customers(teacher_id, id)`. |
| `default_location_id` | `smallint` | Yes | `NULL` | Composite FK `(teacher_id, default_location_id)` → `locations(teacher_id, id)`. |
| `default_duration` | `smallint` | Yes | `30` | Default lesson length in minutes. |
| `plan_lessons` | `smallint` | Yes | `NULL` | Target billable lessons per academic year (`1 Aug – 1 Aug`). `NULL` = non-plan/ad-hoc pupil. |
| `lesson_day` | `smallint` | Yes | `NULL` | JavaScript weekday index (`0` = Sunday, `1` = Monday, …, `6` = Saturday). |
| `lesson_time` | `time` | Yes | `NULL` | Normal weekly start time (`HH:MM:SS`). |
| `is_active` | `boolean` | No | `true` | `false` = archived former student (hidden from Teach and Plan Tracker while keeping billing/statement history). Indexed via `idx_pupils_teacher_active (teacher_id, is_active)`. |
| `teacher_id` | `uuid` | No | `current_teacher_id()` | FK → `public.teachers(id)`. |

### 3.6 `public.lessons`
Lesson diary containing every delivered, missed, or cancelled lesson and PAYG billing state.

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint` | No | Identity | Primary key. |
| `created_at` | `timestamptz` | No | `now()` | Scheduled/delivered lesson date & time (set from `#lessonDateTime` in `logger.html`). |
| `pupil_id` | `smallint` | No | — | Composite FK `(teacher_id, pupil_id)` → `pupils(teacher_id, pupil_id)`. |
| `attendance` | `smallint` | No | — | Composite FK `(teacher_id, attendance)` → `attendance_rules(teacher_id, id)`. |
| `location_id` | `smallint` | Yes | `NULL` | Composite FK `(teacher_id, location_id)` → `locations(teacher_id, id)`. |
| `duration` | `smallint` | Yes | `30` | Lesson duration in minutes. |
| `comments` | `text` | Yes | `NULL` | Private teacher notes (never emailed). |
| `feedback` | `text` | Yes | `NULL` | Customer-facing lesson notes emailed via EmailJS. |
| `file_upload` | `text` | Yes | `NULL` | Legacy single Google Drive attachment URL (still populated with the first attachment's URL for compatibility). |
| `attachments` | `jsonb` | No | `'[]'::jsonb` | Array of `{ name, url, download_url }` objects for multi-PDF lesson attachments (`CHECK (jsonb_typeof(attachments) = 'array')`). |
| `cancellation_date` | `text` | Yes | `NULL` | `YYYY-MM-DD` date string for cancelled/future-cancelled lessons. |
| `cancellation_details` | `text` | Yes | `NULL` | Reason or notes for cancellation/absence. |
| `lesson_fee` | `numeric` | Yes | `0.00` | Computed automatically by `calculate_lesson_fee()` trigger (£), or set to `ROUND(custom_fee, 2)` when `custom_fee IS NOT NULL`. |
| `custom_fee` | `numeric` | Yes | `NULL` | Optional fixed-cost session fee override (e.g. Exam Accompaniment; `CHECK (custom_fee IS NULL OR custom_fee >= 0)`). Excluded from annual payment-plan lesson counts. |
| `charge_description` | `text` | Yes | `NULL` | Optional fixed-cost session label shown on statements, lesson history, and GoCardless PAYG descriptions (e.g. `Exam Accompaniment`). |
| `payg` | `boolean` | Yes | `false` | If `true`, queued for nightly GoCardless one-off charge. |
| `payg_status` | `varchar` | Yes | `NULL` | `NULL` (unprocessed), `'Requested'`, or `'Error: ...'`. |
| `payg_id` | `varchar` | Yes | `NULL` | GoCardless payment ID (`PM...`) created by `sync_payments.py`. |
| `teacher_id` | `uuid` | No | `current_teacher_id()` | FK → `public.teachers(id)`. |

### 3.7 `public.locations`
Teaching venues (e.g. `Studio`, `Online`, school sites) used to determine hourly billing rates.

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `smallint` | No | Identity | Primary key. |
| `location_name` | `text` | No | — | Venue name. |
| `is_active` | `boolean` | No | `true` | `false` = soft-retired venue (hidden from new-lesson/new-pupil dropdowns while preserving historical lessons). Indexed via `idx_locations_teacher_active (teacher_id, is_active)`. |
| `teacher_id` | `uuid` | No | `current_teacher_id()` | FK → `public.teachers(id)`. |

### 3.8 `public.billing_rates`
Effective-dated hourly rates per location.

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `rate_id` | `integer` | No | Sequence | Primary key. |
| `location_id` | `smallint` | No | — | FK → `public.locations(id)`. |
| `effective_from` | `date` | No | — | Date from which this hourly rate applies (`<= lesson_date`). |
| `hourly_rate` | `numeric` | No | — | Hourly rate in GBP (£). |
| `teacher_id` | `uuid` | No | `current_teacher_id()` | FK → `public.teachers(id)`. |

### 3.9 `public.attendance_rules`
Defines attendance categories and whether each category incurs a lesson fee.

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `smallint` | No | Identity | Primary key. |
| `description` | `text` | No | — | Display label (e.g. `Present`, `Cancelled (24h+ notice)`, `Missed / Late Cancel`). |
| `bill` | `boolean` | Yes | `NULL` | `true` = billable & counts toward payment plan; `false` = £0.00 fee. |
| `is_active` | `boolean` | No | `true` | `false` = soft-retired rule (hidden from new-lesson dropdowns while preserving past lessons). Indexed via `idx_attendance_rules_teacher_active (teacher_id, is_active)`. |
| `teacher_id` | `uuid` | No | `current_teacher_id()` | FK → `public.teachers(id)`. |

### 3.10 `public.mandates`
GoCardless Direct Debit mandates synced by `sync_payments.py`.

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | No | — | Primary key (GoCardless mandate ID, `MD...`). |
| `created_at` | `timestamptz` | Yes | `NULL` | Mandate creation timestamp in GoCardless. |
| `reference` | `text` | Yes | `NULL` | Direct Debit reference string. |
| `status` | `text` | Yes | `NULL` | GoCardless status (e.g. `active`, `cancelled`, `expired`). |
| `customer` | `uuid` | Yes | `NULL` | FK → `public.customers(id)`. |
| `teacher_id` | `uuid` | No | `current_teacher_id()` | FK → `public.teachers(id)`. |

### 3.11 `public.payments`
GoCardless Direct Debit payments synced by `sync_payments.py` (`id` like `PM...`) and manual BACS/Cash/Other payments recorded in `billing.html` / `statement.html` (`id` like `MAN_...`).

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | No | — | Primary key (`PM...` for GoCardless, `MAN_...` for manual entries). |
| `created_at` | `timestamptz` | Yes | `NULL` | Creation timestamp. |
| `charge_date` | `date` | Yes | `NULL` | Direct Debit collection date or manual payment received date. |
| `amount` | `numeric` | Yes | `NULL` | Gross amount in GBP (£). |
| `amount_refunded` | `numeric` | Yes | `NULL` | Refunded amount in GBP (£). |
| `currency` | `text` | Yes | `NULL` | ISO currency code (`GBP`). |
| `description` | `text` | Yes | `NULL` | GoCardless description or optional manual reference/note. |
| `status` | `text` | Yes | `NULL` | Payment status (`pending_submission`, `submitted`, `confirmed`, `paid_out`, `failed`, `cancelled`, etc.). Manual entries use `'confirmed'`. |
| `payment_method` | `text` | No | `'gocardless'` | `CHECK (payment_method IN ('gocardless', 'bacs', 'cash', 'other'))`. |
| `transaction_fee` | `numeric` | Yes | `NULL` | Reserved for transaction fee tracking. |
| `payout_date` | `text` | Yes | `NULL` | Reserved for payout date tracking. |
| `mandate` | `text` | Yes | `NULL` | FK → `public.mandates(id)` (`NULL` for manual BACS/Cash/Other payments). |
| `customer_id` | `uuid` | Yes | `NULL` | Composite FK `(teacher_id, customer_id)` → `customers(teacher_id, id)`. Indexed via `idx_payments_teacher_customer_id`. |
| `customer` | `text` | Yes | `NULL` | Legacy customer UUID text column populated alongside `customer_id`. |
| `teacher_id` | `uuid` | No | `current_teacher_id()` | FK → `public.teachers(id)`. |

### 3.12 `public.teacher_integrations` *(Server-Only)*
Stores per-teacher third-party integration credentials (such as GoCardless access tokens) and nightly sync status. RLS is enabled with **zero** client policies and table grants are revoked from `anon` and `authenticated`; only `service_role` (Edge Functions and `sync_payments.py`) can access this table.

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | Primary key. |
| `teacher_id` | `uuid` | No | — | FK → `public.teachers(id)` (`ON DELETE CASCADE`). `UNIQUE (teacher_id, provider)`. |
| `provider` | `text` | No | — | `CHECK (provider IN ('gocardless'))`. |
| `access_token` | `text` | No | — | GoCardless API access token (never returned to browser clients). |
| `environment` | `text` | No | `'live'` | `'live'` or `'sandbox'`. |
| `connection_mode` | `text` | No | `'token'` | `'token'` (API token) or `'oauth'` (GoCardless Partner Connect). |
| `organisation_id` | `text` | Yes | `NULL` | GoCardless organisation/creditor ID. |
| `organisation_name` | `text` | Yes | `NULL` | GoCardless organisation/creditor display name. |
| `connected_at` | `timestamptz` | No | `now()` | Timestamp when connected. |
| `updated_at` | `timestamptz` | No | `now()` | Last updated timestamp. |
| `last_sync_at` | `timestamptz` | Yes | `NULL` | Timestamp of most recent `sync_payments.py` run for this teacher. |
| `last_sync_status` | `text` | Yes | `NULL` | `'ok'` or `'error'`. |
| `last_sync_error` | `text` | Yes | `NULL` | Error summary if the last nightly sync failed. |

### 3.13 `public.unavailable_periods`
"Not Teaching" blocks stored natively in Supabase via `schedule.html` (with optional Google Calendar sync).

| Column | Type | Nullable | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | Primary key. |
| `title` | `text` | No | — | Reason / holiday title (e.g. `Half Term`, `Christmas Break`). |
| `start_at` | `timestamptz` | No | — | Inclusive interval start timestamp. |
| `end_at` | `timestamptz` | No | — | Exclusive interval end timestamp (for all-day events, midnight after the final day). |
| `is_all_day` | `boolean` | No | `false` | Whether the period is an all-day date range vs. specific hours. |
| `google_event_id` | `text` | Yes | `NULL` | Corresponding Google Calendar event ID (when optional Google sync is used). |
| `created_at` | `timestamptz` | No | `now()` | Record creation timestamp. |
| `teacher_id` | `uuid` | No | `current_teacher_id()` | FK → `public.teachers(id)`. |

---

## 4. SQL Views

Configured with **`security_invoker = true`**, ensuring underlying table RLS policies apply to the querying authenticated teacher.

### 4.1 `public.customer_balances`
Used by `billing.html` and `logger.html` to display real-time account balances.

- **Columns:** `customer_id`, `customer_name`, `starting_balance`, `total_payments`, `total_lesson_fees`, `current_balance_owed`
- **Calculation:**
  $$\text{current\_balance\_owed} = \text{starting\_balance} + \sum \text{lessons.lesson\_fee} - \sum (\text{payments.amount} - \text{payments.amount\_refunded})$$
- **Included Payment Statuses:** All payments linked via `COALESCE(p.customer_id, m.customer)` (`LEFT JOIN mandates m`) with `status IN ('pending_submission', 'submitted', 'confirmed', 'paid_out')` reduce the balance owed — covering both GoCardless Direct Debits and manual BACS/Cash/Other payments.
- **Sign Convention:** Positive `current_balance_owed` = customer owes money; negative = customer is in credit; `0` = settled.

---

## 5. Postgres Functions & Triggers

| Function | Security | Trigger / Caller | Behaviour |
| :--- | :--- | :--- | :--- |
| `current_teacher_id()` | `SECURITY DEFINER` (`STABLE`) | Column defaults & RLS policies | Returns `id` from `public.teachers` where `auth_user_id = auth.uid()` and `is_active = true`. |
| `is_current_user_admin()` | `SECURITY DEFINER` (`STABLE`) | `teachers` RLS & `guard_teacher_privileged_fields` | Returns `true` iff caller has an active `public.teachers` row with `is_admin = true`. |
| `calculate_lesson_fee()` | `SECURITY INVOKER` | `BEFORE INSERT OR UPDATE` on `public.lessons` (`set_lesson_fee_before_insert`) | Populates `NEW.teacher_id` if null; skips recalculation on `UPDATE` if `attendance`, `location_id`, `duration`, and `created_at` are unchanged; converts `created_at` to `Europe/London` date; sets `lesson_fee = 0.00` if `attendance_rules.bill` is `false`; otherwise looks up the most recent `billing_rates.hourly_rate` for `(location_id, teacher_id)` where `effective_from <= lesson_date` and sets `ROUND((duration / 60.0) * hourly_rate, 2)`. |
| `handle_new_auth_user()` | `SECURITY DEFINER` | `AFTER INSERT` on `auth.users` (`on_auth_user_created`) | Derives `display_name` from `raw_user_meta_data` (`display_name` → `full_name` → `name` → formatted email prefix) and inserts an active, non-admin row into `public.teachers`. |
| `seed_new_teacher_defaults()` | `SECURITY DEFINER` | `AFTER INSERT` on `public.teachers` (`trg_seed_new_teacher_defaults`) | Seeds default `locations` (`Studio`, `Online`), `attendance_rules` (`Present` [bill=true], `Cancelled (24h+ notice)` [bill=false], `Missed / Late Cancel` [bill=true]), and 9 default Tuxedo & Woodland `teacher_settings` rows. |
| `guard_teacher_privileged_fields()` | `SECURITY DEFINER` | `BEFORE UPDATE` on `public.teachers` (`trg_guard_teacher_privileged_fields`) | Raises an exception if a non-admin authenticated user attempts to modify `is_admin`, `is_active`, or `auth_user_id`. |
| `rls_auto_enable()` | `SECURITY DEFINER` | DDL Event Trigger (`CREATE TABLE` / `CREATE TABLE AS` / `SELECT INTO`) | Automatically enables Row-Level Security on any newly created table in the `public` schema. |

---

## 6. Row-Level Security (RLS) Policy Matrix

| Table | Policy Name | Command | Target Roles | Predicate (`USING` / `WITH CHECK`) |
| :--- | :--- | :--- | :--- | :--- |
| `app_settings` | `app_settings_no_direct_access` | `ALL` | `anon`, `authenticated` | `false` / `false` (Service role only) |
| `teachers` | `teachers_select_own` | `SELECT` | `authenticated` | `auth_user_id = auth.uid()` |
| `teachers` | `teachers_admin_select_all` | `SELECT` | `authenticated` | `(auth_user_id = auth.uid()) OR is_current_user_admin()` |
| `teachers` | `teachers_update_own` | `UPDATE` | `authenticated` | `auth_user_id = auth.uid()` (guarded by `trg_guard_teacher_privileged_fields`) |
| `teacher_settings` | `teacher_settings_all_own` | `ALL` | `authenticated` | `teacher_id = current_teacher_id()` |
| `attendance_rules`, `billing_rates`, `customers`, `lessons`, `locations`, `mandates`, `payments`, `pupils`, `unavailable_periods` | `<table_name>_tenant_isolation` | `ALL` | `authenticated` | `teacher_id = current_teacher_id()` |

---

## 7. Supabase Edge Functions

### `admin-create-teacher`
- **Endpoint:** `POST https://rjlldqbqkmbgluoafapz.supabase.co/functions/v1/admin-create-teacher`
- **JWT Verification:** `verify_jwt: true` (requires `Authorization: Bearer <access_token>`)
- **Caller Authorization:** Validates the caller's token via `auth.getUser()`, then queries `public.teachers` with the service-role client to verify `is_active === true` and `is_admin === true` (returns `403` otherwise).
- **Request Body (JSON):**
  ```json
  {
    "email": "new.teacher@example.com",
    "display_name": "Alex Morgan",
    "password": "optional-min-8-chars"
  }
  ```
  If `password` is omitted or blank, a cryptographically random 16-character temporary password is generated.
- **Side Effects:** Calls `auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name } })`, which fires `on_auth_user_created` → `trg_seed_new_teacher_defaults`.
- **Response Body (`200 OK`):**
  ```json
  {
    "ok": true,
    "teacher": {
      "id": "<uuid>",
      "auth_user_id": "<uuid>",
      "display_name": "Alex Morgan",
      "email": "new.teacher@example.com",
      "is_active": true,
      "is_admin": false,
      "created_at": "2026-12-15T12:00:00Z"
    },
    "temporary_password": "<generated-password-or-null>"
  }
  ```

### `admin-manage-teacher`
- **Endpoint:** `POST https://rjlldqbqkmbgluoafapz.supabase.co/functions/v1/admin-manage-teacher`
- **JWT Verification:** `verify_jwt: true` (requires `Authorization: Bearer <access_token>` from an active `is_admin = true` teacher).
- **Supported Actions (JSON `action` + `teacher_id`):**
  - `set_active` (`{ action: "set_active", teacher_id, is_active }`): Updates `public.teachers.is_active` and toggles Supabase Auth `ban_duration` (`'876000h'` vs `'none'`). Blocks an admin from deactivating their own account.
  - `send_reset` (`{ action: "send_reset", teacher_id, redirect_to }`): Triggers `auth.resetPasswordForEmail(...)` for the target teacher's email.
  - `set_temp_password` (`{ action: "set_temp_password", teacher_id }`): Replaces the target teacher's password with a cryptographically random 16-character temporary password and returns `{ ok: true, temporary_password }` once.

### `generate-lesson-note`
- **Endpoint:** `POST https://rjlldqbqkmbgluoafapz.supabase.co/functions/v1/generate-lesson-note`
- **JWT Verification:** `verify_jwt: true` (requires `Authorization: Bearer <access_token>` from an active `public.teachers` row).
- **Behaviour:** Resolves `GEMINI_API_KEY` from Edge Function secrets (falling back server-side to `public.teacher_settings` so no key is ever sent to the browser), calls Gemini (`gemini-4-hydrogen` by default) with structured pupil/schedule/cancellation context, and returns `{ ok: true, note }`.
