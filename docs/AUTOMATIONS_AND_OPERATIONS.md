# Automations, External Bridges & Operations Guide

This document covers all scheduled workflows, third-party bridges, Google Drive assets, configuration secrets, and operational runbooks for **Lesson Manager**.

---

## 1. Automated & Manual Background Processes Summary

| Schedule / Trigger | Process | Runtime | Primary Target(s) |
| :--- | :--- | :--- | :--- |
| **00:30 UTC Daily** | Nightly Google Sheets Snapshot | Google Apps Script Time Trigger | Exports all 12 `public` Supabase tables into a new dated Google Sheet in Drive folder `LessonManager Backups`. |
| **02:00 UTC Daily** (+ Manual) | `Sync GoCardless Payments` (`.github/workflows/schedule.yml`) | GitHub Actions (`sync_payments.py`) | Syncs GoCardless customers, mandates, and payments into Supabase; charges unprocessed `payg = true` lessons. |
| **On Push to `main`** | `pages-build-deployment` | GitHub Actions (GitHub Pages) | Publishes static frontend to `https://thepricestudio-a11y.github.io/Lesson-Manager/`. |
| **On User Action** | Lesson Attachment Upload | Google Apps Script Web App | Saves base64 attachment from `logger.html` into Google Drive and returns link. |
| **On User Action** | Calendar Availability Sync | Google Apps Script Web App | Creates/updates/deletes Google Calendar "Not Teaching" events and updates `public.unavailable_periods`. |
| **On Admin Action** | Teacher Provisioning | Supabase Edge Function (`admin-create-teacher`) | Creates confirmed Auth user and triggers automatic seeding of teacher profile & defaults. |

---

## 2. GoCardless Sync & Nightly PAYG Pipeline (`sync_payments.py`)

Triggered by `.github/workflows/schedule.yml` daily at `02:00 UTC` (or manually via the **Actions → Sync GoCardless Payments → Run workflow** button).

### Step-by-Step Execution (Multi-Teacher)
1. **Teacher Job Discovery (`collect_sync_jobs`):**
   - Queries all active teachers (`public.teachers.is_active = true`) and all rows in `public.teacher_integrations` where `provider = 'gocardless'`.
   - Builds one sync job per connected active teacher using that teacher's own stored `access_token` and `environment` (`live` or `sandbox`).
   - **Automatic Legacy Fallback:** If `GOCARDLESS_TOKEN` is set in GitHub Actions secrets and the primary studio owner (`TEACHER_EMAIL`, defaulting to `thepricestudio@gmail.com`) does not yet have a row in `teacher_integrations`, automatically runs a sync job for them using `GOCARDLESS_TOKEN` so existing Direct Debit syncs continue uninterrupted.
   - Each teacher runs inside an isolated `try / except`: if one teacher's token is revoked or errors, the error is recorded on their `teacher_integrations` row (`last_sync_status = 'error'`, `last_sync_error`) and all other teachers still complete normally.
2. **Step 1 — Sync Customers:**
   - Fetches all customers from the teacher's GoCardless account and all Supabase `customers` for that `teacher_id`.
   - Matches each GoCardless customer to an existing Supabase customer in priority order:
     1. Exact `gocardless_id` match
     2. Case-insensitive `email` match
     3. Unambiguous case-insensitive `given_name + family_name` match (only for Supabase customers without a `gocardless_id` whose full name appears once)
   - Upserts `gocardless_id` (and `phone_number` / `company_name` if present) onto matched Supabase rows. `AUTO_INSERT_NEW_CUSTOMERS` is `False` by default.
3. **Step 2 — Sync Mandates:**
   - Fetches all GoCardless mandates, maps `m.links.customer` (`CU...`) to the Supabase `customers.id` UUID, and upserts matched mandates into `public.mandates`.
4. **Step 3 — Sync Payments:**
   - Fetches GoCardless payments with `charge_date[gte] = '2026-08-01'`.
   - Skips any payment whose mandate was not synced in Step 2, converts pence to decimal GBP (`amount / 100.0`, `amount_refunded / 100.0`), and upserts into `public.payments` with `payment_method = 'gocardless'` and `customer_id = <uuid>`.
   - **Safe with Manual Payments:** Only GoCardless `PM...` IDs are upserted; manual BACS/Cash/Other rows (`MAN_...`) are never modified or deleted.
5. **Step 4 — Nightly PAYG Sweep:**
   - Queries `public.lessons` where `teacher_id = <id>`, `payg = true`, and `payg_status IS NULL`.
   - Resolves `pupil_id` → `customers.id` → active GoCardless mandate (`mandates.status = 'active'`).
   - If an active mandate exists and `lesson_fee > 0`:
     - Calls `gc_client.payments.create` in `GBP` with header **`Idempotency-Key: lesson-payg-<lesson_id>`** (preventing duplicate charges on retry).
     - Updates the lesson row to `payg_status = 'Requested'` and `payg_id = <payment.id>`.
   - Otherwise records diagnostic status (`'Error: No Customer Assigned'`, `'Error: Missing mandate or zero fee'`, or `'Error: <truncated exception>'`).

> **Re-trying a failed PAYG charge:** Once the underlying issue is fixed (for example, linking the customer's GoCardless mandate), reset `payg_status` to `NULL` on that `public.lessons` row so the next nightly or manual workflow run picks it up.

### GoCardless Connection Edge Function (`manage-gocardless-connection`)
Authenticated active-teacher endpoint powering **⚙️ Studio → Studio Setup**:
- `status`: returns connected state, masked token hint, environment, organisation name, last sync time/status, `legacy_fallback` flag, and whether one-click Partner OAuth is enabled (`oauth_available`). Never returns raw tokens.
- `connect_token`: validates a pasted Read/Write access token live against `GET /creditors` before saving to `public.teacher_integrations`.
- `oauth_start` / `oauth_complete`: full GoCardless Partner OAuth 2.0 flow with HMAC-SHA256 signed `state` — lights up automatically once `GOCARDLESS_CLIENT_ID` and `GOCARDLESS_CLIENT_SECRET` (plus optional `GOCARDLESS_OAUTH_ENV`) are added to Supabase Edge Function secrets.
- `disconnect`: removes the teacher's saved row from `public.teacher_integrations` without deleting any historical payments.

---

## 3. Google Workspace & Apps Script Bridges

Because Google Apps Script source code lives in `script.google.com` rather than this Git repository, keep the expected HTTP contracts documented below whenever editing the scripts in Google Drive.

### 3.1 Google Drive Projects & Folders Inventory
- **Apps Script Projects in Drive:**
  - `Lesson Logger App` — Studio automation script project (calendar / logger helpers).
  - `New Lesson Diary file upload` — Drive file upload endpoint for lesson attachments.
- **Key Drive Folders:**
  - `LessonManager Backups` — Stores daily `00:30 UTC` backup spreadsheets (`Lesson Manager Backup - YYYY-MM-DD 00:30`).
  - `Lesson_Uploads` (and Drive root) — Stores timestamp-prefixed uploaded lesson files (`<epoch_ms>_<filename>.pdf`).

### 3.2 Bridge HTTP Contracts

#### A. Lesson File Upload Bridge (`GOOGLE_SCRIPT_URL` in `logger.html`)
- **Request:** `POST` JSON `{ "filename": "<ms>_<name>", "mimeType": "<mime>", "base64": "<raw_base64>" }`
- **Response:** `{ "url": "https://drive.google.com/...", "error": null }`

#### B. Calendar Availability Bridge (`APPS_SCRIPT_URL` in `schedule.html`, optional)
`schedule.html` writes directly to `public.unavailable_periods` by default when `calendar_api_secret` is not configured. When a teacher has `calendar_api_secret` in `teacher_settings`, mutations route through the `thepricestudio@gmail.com` Apps Script bridge:
- **Request:** `POST` (`Content-Type: text/plain;charset=utf-8`) JSON:
  ```json
  {
    "action": "create | update | delete | provision_calendar",
    "calendar_id": "<optional google_calendar_id from teacher_settings>",
    "google_event_id": "<optional-for-create>",
    "title": "Half Term",
    "start_at": "2026-10-26T00:00:00.000Z",
    "end_at": "2026-11-02T00:00:00.000Z",
    "is_all_day": true,
    "teacher_name": "<used by provision_calendar>",
    "teacher_email": "<used by provision_calendar>",
    "secret": "<calendar_api_secret from teacher_settings>"
  }
  ```
- **Response:** `{ "ok": true }` for `create`/`update`/`delete`, or `{ "ok": true, "calendar_id": "c_...@group.calendar.google.com" }` for `provision_calendar` (auto-creates a private secondary calendar inside `thepricestudio@gmail.com` for that teacher so they can invite it from their personal phone calendar without sharing the tool account password).

---

## 4. Secrets & Configuration Matrix

Never commit secret values to this public repository.

| Secret / Setting | Where Stored | Consumed By | Purpose |
| :--- | :--- | :--- | :--- |
| `GOCARDLESS_TOKEN` | GitHub Actions Repository Secret | `schedule.yml` → `sync_payments.py` | Live GoCardless Pro API access token (read customers/mandates/payments + create PAYG payments). |
| `SUPABASE_URL` | GitHub Actions Repository Secret | `schedule.yml` → `sync_payments.py` | Supabase project REST URL (`https://rjlldqbqkmbgluoafapz.supabase.co`). |
| `SUPABASE_KEY` | GitHub Actions Repository Secret | `schedule.yml` → `sync_payments.py` | Supabase **service-role** key (bypasses RLS for unattended nightly batch sync). |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Edge Function Env (Auto) | `admin-create-teacher`, `admin-manage-teacher` | Built-in Edge Function env var used for admin teacher provisioning, deactivation, and password resets. |
| `GEMINI_API_KEY` (or server-side `gemini_api_key`) | Supabase Edge Function Secret (fallback: `teacher_settings` read server-side) | `generate-lesson-note` Edge Function | Server-side Gemini key used to draft next-lesson closing notes for all active teachers without exposing any key to the browser. |
| `calendar_api_secret` | `public.teacher_settings` (per teacher) | `schedule.html` | Optional shared secret enabling two-way sync with the `thepricestudio@` Calendar Bridge Apps Script. |
| `google_calendar_id` | `public.teacher_settings` (per teacher) | `schedule.html` | Optional private secondary calendar ID (`c_...@group.calendar.google.com`) used for per-teacher sync and `.vcf` phone contact download. |
| `supabaseKey` (Publishable) | `js/supabase-config.js` | Browser pages | Public Supabase publishable key; safe in client code because all tables enforce RLS. |
| `EMAILJS_PUBLIC_KEY` | `logger.html` | Browser (`@emailjs/browser@4`) | Public EmailJS client identifier paired with `EMAILJS_SERVICE_ID` and `EMAILJS_TEMPLATE_ID`. |

---

## 5. Backup & Operational Runbooks

### 5.1 Database Backups
- **Automated Nightly Sheets Snapshot (`00:30 UTC`):** Exports all 12 `public` tables (`lessons`, `payments`, `mandates`, `customers`, `pupils`, `billing_rates`, `attendance_rules`, `locations`, `unavailable_periods`, `teachers`, `teacher_settings`, and `app_settings`) into individual tabs in `LessonManager Backups` on Google Drive for quick human inspection or spreadsheet recovery.
- **Supabase Platform Backups:** Use Supabase's dashboard backups or run `pg_dump` before applying any destructive database migration or schema refactor.

### 5.2 Provisioning a New Teacher
1. Log in as an admin teacher (`is_admin = true`) and open **Manage Teachers** (`admin-teachers.html`).
2. Enter the teacher's email, display name, and optional initial password, then submit.
3. Database triggers automatically create `public.teachers`, default `locations` (`Studio`, `Online`), default `attendance_rules`, and default `teacher_settings`.
4. **Post-creation checklist for the new teacher:**
   - Add hourly rates in `public.billing_rates` for each of the new teacher's `locations` (until rates exist, `calculate_lesson_fee()` defaults to `£0.00`).
   - Configure appearance and `reply_to_email` in `customize.html`.
   - If the teacher uses AI lesson notes or the Calendar bridge, add `gemini_api_key` / `calendar_api_secret` rows for their `teacher_id` in `public.teacher_settings`.

### 5.3 Troubleshooting Common Issues
- **Lesson logged with `£0.00` fee unexpectedly:** Check `public.attendance_rules.bill` for the chosen attendance status, and verify `public.billing_rates` has a row for that `teacher_id` and `location_id` with `effective_from <= lesson_date`.
- **Customer shows `"No GC Profile"` on Billing Dashboard:** Either wait for the `02:00 UTC` `Sync GoCardless Payments` run (ensuring their email in `customers` matches GoCardless), trigger the workflow manually in GitHub Actions, or paste their `CU...` ID directly in `edit-details.html`.
- **Gemini note helper falls back to standard text in `logger.html`:** Verify `gemini_api_key` is populated in `public.teacher_settings` for the logged-in teacher and that `GEMINI_MODEL` in `logger.html` matches an active model identifier on `generativelanguage.googleapis.com`.
