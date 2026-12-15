# Automations, External Bridges & Operations Guide

This document covers all scheduled workflows, third-party bridges, Google Drive assets, configuration secrets, and operational runbooks for **Lesson Manager**.

---

## 1. Automated & Manual Background Processes Summary

| Schedule / Trigger | Process | Runtime | Primary Target(s) |
| :--- | :--- | :--- | :--- |
| **00:30 UTC Daily** | Nightly Google Sheets Snapshot | Google Apps Script Time Trigger | Exports 9 Supabase tables into a new dated Google Sheet in Drive folder `LessonManager Backups`. |
| **02:00 UTC Daily** (+ Manual) | `Sync GoCardless Payments` (`.github/workflows/schedule.yml`) | GitHub Actions (`sync_payments.py`) | Syncs GoCardless customers, mandates, and payments into Supabase; charges unprocessed `payg = true` lessons. |
| **On Push to `main`** | `pages-build-deployment` | GitHub Actions (GitHub Pages) | Publishes static frontend to `https://thepricestudio-a11y.github.io/Lesson-Manager/`. |
| **Manual (`workflow_dispatch`)** | `Manual Supabase Backup` (`.github/workflows/supabasebackup.yaml`) | GitHub Actions (`pg_dump`) | Produces full SQL dump (`supabase_backup.sql`) saved as a 30-day GitHub Actions artifact. |
| **On User Action** | Lesson Attachment Upload | Google Apps Script Web App | Saves base64 attachment from `logger.html` into Google Drive and returns link. |
| **On User Action** | Calendar Availability Sync | Google Apps Script Web App | Creates/updates/deletes Google Calendar "Not Teaching" events and updates `public.unavailable_periods`. |
| **On User Action** | Receipt Upload & Gemini OCR | Google Apps Script Web App (`Expenses`) | Uploads receipt to Google Drive and extracts structured expense fields via Gemini API. |
| **On Admin Action** | Teacher Provisioning | Supabase Edge Function (`admin-create-teacher`) | Creates confirmed Auth user and triggers automatic seeding of teacher profile & defaults. |

---

## 2. GoCardless Sync & Nightly PAYG Pipeline (`sync_payments.py`)

Triggered by `.github/workflows/schedule.yml` daily at `02:00 UTC` (or manually via the **Actions → Sync GoCardless Payments → Run workflow** button).

### Step-by-Step Execution
1. **Teacher Resolution:** Looks up the active `public.teachers.id` matching `TEACHER_EMAIL` (optional env var; defaults to the primary studio owner email). Raises `RuntimeError` if no active teacher matches.
2. **Step 1 — Sync Customers:**
   - Fetches all customers from GoCardless (`live` environment) and all Supabase `customers` for `TEACHER_ID`.
   - Skips any addresses in `ignored_emails`.
   - Matches each GoCardless customer to an existing Supabase customer in priority order:
     1. Exact `gocardless_id` match
     2. Case-insensitive `email` match
     3. Unambiguous case-insensitive `given_name + family_name` match (only for Supabase customers without a `gocardless_id` whose full name appears once)
   - Upserts `gocardless_id` (and `phone_number` / `company_name` if present in GoCardless) onto matched Supabase rows.
   - `AUTO_INSERT_NEW_CUSTOMERS` is set to `False` by default: unmatched GoCardless customers are logged as warnings rather than auto-created, because studio onboarding begins in `onboarding.html`.
3. **Step 2 — Sync Mandates:**
   - Fetches all GoCardless mandates, maps `m.links.customer` (`CU...`) to the Supabase `customers.id` UUID, and upserts into `public.mandates`.
4. **Step 3 — Sync Payments:**
   - Fetches GoCardless payments with `charge_date[gte] = '2026-08-01'`.
   - Converts minor units (pence) to decimal GBP (`amount / 100.0`, `amount_refunded / 100.0`) and upserts into `public.payments`.
5. **Step 4 — Nightly PAYG Sweep:**
   - Queries `public.lessons` where `teacher_id = TEACHER_ID`, `payg = true`, and `payg_status IS NULL`.
   - Resolves `pupil_id` → `customers.id` → active GoCardless mandate (`mandates.status = 'active'`).
   - If an active mandate exists and `lesson_fee > 0`:
     - Calls `gc_client.payments.create` in `GBP` for `int(float(fee) * 100)` pence with description `"Lesson PAYG Charge"`, `metadata: {"lesson_id": str(lesson["id"])}`, and header **`Idempotency-Key: lesson-payg-<lesson_id>`** (preventing duplicate charges if a job retries).
     - Updates the lesson row to `payg_status = 'Requested'` and `payg_id = <payment.id>`.
   - Otherwise (or if GoCardless returns an API error), records diagnostic status on the lesson row:
     - `'Error: No Customer Assigned'`
     - `'Error: Missing mandate or zero fee'`
     - `'Error: <truncated exception>'`

> **Re-trying a failed PAYG charge:** Once the underlying issue is fixed (for example, linking the customer's GoCardless mandate), reset `payg_status` to `NULL` on that `public.lessons` row so the next nightly or manual workflow run picks it up.

---

## 3. Google Workspace & Apps Script Bridges

Because Google Apps Script source code lives in `script.google.com` rather than this Git repository, keep the expected HTTP contracts documented below whenever editing the scripts in Google Drive.

### 3.1 Google Drive Projects & Folders Inventory
- **Apps Script Projects in Drive:**
  - `Lesson Logger App` — Studio automation script project (calendar / logger helpers).
  - `New Lesson Diary file upload` — Drive file upload endpoint for lesson attachments.
  - `Expenses` — Receipt Drive uploader and Gemini OCR model/extraction endpoint.
- **Key Drive Folders:**
  - `LessonManager Backups` — Stores daily `00:30 UTC` backup spreadsheets (`Lesson Manager Backup - YYYY-MM-DD 00:30`).
  - `Lesson_Uploads` (and Drive root) — Stores timestamp-prefixed uploaded lesson files (`<epoch_ms>_<filename>.pdf`).

### 3.2 Bridge HTTP Contracts

#### A. Lesson File Upload Bridge (`GOOGLE_SCRIPT_URL` in `logger.html`)
- **Request:** `POST` JSON `{ "filename": "<ms>_<name>", "mimeType": "<mime>", "base64": "<raw_base64>" }`
- **Response:** `{ "url": "https://drive.google.com/...", "error": null }`

#### B. Calendar Availability Bridge (`APPS_SCRIPT_URL` in `availability.html`)
- **Request:** `POST` (`Content-Type: text/plain;charset=utf-8`) JSON:
  ```json
  {
    "action": "create | update | delete",
    "google_event_id": "<optional-for-create>",
    "title": "Half Term",
    "start_at": "2026-10-26T00:00:00.000Z",
    "end_at": "2026-11-02T00:00:00.000Z",
    "is_all_day": true,
    "secret": "<calendar_api_secret from teacher_settings>"
  }
  ```
- **Response:** `{ "ok": true }` (or `{ "error": "<message>" }`), after mutating Google Calendar and syncing `public.unavailable_periods`.

#### C. Receipt OCR Bridge (`GOOGLE_SCRIPT_URL` in `receipts.html`)
- **Model List (`GET`):** Returns `{ "success": true, "models": ["models/gemini-1.5-flash", ...] }`.
- **Scan & Upload (`POST`):** Accepts `{ "filename", "mimeType", "base64", "model" }` and returns:
  ```json
  {
    "success": true,
    "url": "https://drive.google.com/...",
    "extracted": {
      "merchant_name": "...",
      "total_amount": 12.99,
      "category": "Studio Equipment",
      "expense_date": "2026-12-15",
      "notes": "..."
    }
  }
  ```

---

## 4. Secrets & Configuration Matrix

Never commit secret values to this public repository.

| Secret / Setting | Where Stored | Consumed By | Purpose |
| :--- | :--- | :--- | :--- |
| `GOCARDLESS_TOKEN` | GitHub Actions Repository Secret | `schedule.yml` → `sync_payments.py` | Live GoCardless Pro API access token (read customers/mandates/payments + create PAYG payments). |
| `SUPABASE_URL` | GitHub Actions Repository Secret | `schedule.yml` → `sync_payments.py` | Supabase project REST URL (`https://rjlldqbqkmbgluoafapz.supabase.co`). |
| `SUPABASE_KEY` | GitHub Actions Repository Secret | `schedule.yml` → `sync_payments.py` | Supabase **service-role** key (bypasses RLS for unattended nightly batch sync). |
| `SUPABASE_DB_URL` | GitHub Actions Repository Secret | `supabasebackup.yaml` | Direct Postgres connection URI used by `pg_dump`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Edge Function Env (Auto) | `admin-create-teacher` | Built-in Edge Function env var used to call `auth.admin.createUser()`. |
| `gemini_api_key` | `public.teacher_settings` (per teacher) | `logger.html` | Authenticates browser calls to Gemini for next-lesson closing note generation. |
| `calendar_api_secret` | `public.teacher_settings` (per teacher) | `availability.html` | Shared secret verified by the Calendar Bridge Apps Script web app. |
| `supabaseKey` (Publishable) | `js/supabase-config.js` | Browser pages | Public Supabase publishable key; safe in client code because all tables enforce RLS. |
| `EMAILJS_PUBLIC_KEY` | `logger.html` | Browser (`@emailjs/browser@4`) | Public EmailJS client identifier paired with `EMAILJS_SERVICE_ID` and `EMAILJS_TEMPLATE_ID`. |

---

## 5. Backup & Operational Runbooks

### 5.1 Database Backups
Two complementary backup mechanisms protect studio data:
1. **Automated Nightly Sheets Snapshot (`00:30 UTC`):** Exports `lessons`, `payments`, `mandates`, `customers`, `pupils`, `billing_rates`, `attendance_rules`, `locations`, and `receipts` into individual tabs in `LessonManager Backups` on Google Drive for quick human inspection or spreadsheet recovery.
2. **Full SQL Schema & Data Dump (Manual GitHub Action):**
   - Go to **GitHub → Actions → Manual Supabase Backup → Run workflow**.
   - Download the `supabase-manual-backup` artifact (`supabase_backup.sql`), which contains full DDL and data across all schemas dumped via `pg_dump --clean --if-exists --quote-all-identifiers`.
   - Run this before applying any destructive database migration or schema refactor.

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
