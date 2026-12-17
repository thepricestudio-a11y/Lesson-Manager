# Lesson Manager Upgrade Roadmap

This is the single roadmap for upgrading **Lesson Manager (Studio Hub)**. It replaces two earlier documents:

- *UI Tidy-Up & Workflow Modernization Roadmap* (`UI_REDESIGN_ROADMAP.md`, steps UI-1 to UI-5)
- *Multi-Teacher Migration Roadmap* (`MULTI_TEACHER_ROADMAP.md`, Phases 1–7)

The two plans changed the same pages (`index.html`, `logger.html`, `statement.html`, `availability.html`, the settings area), so they are now merged into one sequence of **stages**. Each stage ships a cleaner interface **and** the multi-teacher features for the pages it touches, so no page is rebuilt twice.

> [!NOTE]
> **About the "🔍 Opus review" notes:** This roadmap was consolidated and reviewed by Claude Opus against the actual code in this repository. Wherever the review **corrected** something in the earlier roadmaps or **added/improved** something, it is marked with a **🔍 Opus review** note. A full list is in [Section 7](#7-summary-of-opus-review-changes). Everything else is carried over unchanged from the original roadmaps.

---

## 1. Product Model & Design Goals

### 1.1 Product model (from the Multi-Teacher roadmap)

1. **Independent teachers:** Every teacher runs a separate business with strict data privacy, their own teaching locations and hourly rates, their own academic-year availability, their own student file attachments, and their own branded statements and emails.
2. **Payments — own GoCardless + BACS / Cash:**
   - Teachers are encouraged to connect **their own GoCardless account** for automated Direct Debit reconciliation and nightly Pay-As-You-Go (PAYG) charging.
   - Teachers can also record **BACS, Cash, or other direct payments** against any customer account, instead of or alongside GoCardless (e.g. a Direct Debit customer making a one-off BACS catch-up payment).

### 1.2 Confirmed teaching workflows (from the UI roadmap)

1. **Tablet + desktop first, responsive down to mobile:**
   - Teachers use a **tablet when teaching in schools** and a **desktop in the studio**.
   - Pages move from narrow single-column layouts to wide, touch-friendly (`44px+` controls) responsive 2-column workspaces (`max-width: 1120px`).

   > [!NOTE]
   > **🔍 Opus review — correction:** The UI roadmap said every page was stuck at "550–650px". That is true for the core pages (`logger` 550px, `menu` 550px, `edit-details`/`onboarding` 600px, `admin-teachers` 620px, `availability`/`billing` 650px), but `plan-tracker` (960px), `statement` (800px) and `customize` (780px) are already wider and need less layout work.

2. **Pick the pupil at the start of the lesson:** Teachers select the pupil when the lesson begins so they can read previous notes while teaching, then complete today's log and send feedback at the end.
3. **No more hub-and-spoke navigation:** Replace the 8-button `menu.html` hub with a persistent top navigation bar of **5 areas**.
4. **Keep personal studio identity & themes:** Keep 100% of `js/theme.js` — all 11 presets, custom colour pickers, Google Fonts, randomised banner emojis, and the interactive Christmas mode — inside a cleaner card and typography system.

---

## 2. Current Progress

```mermaid
flowchart LR
    S0["✅ Stage 0<br/>Multi-Tenancy, Branding<br/>& Admin Onboarding<br/>(old Phases 1–3)"] --> S1["✅ Stage 1<br/>Design System, Top Nav<br/>& Login"]
    S1 --> S2["✅ Stage 2<br/>Side-by-Side Teach View"]
    S2 --> S3["✅ Stage 3<br/>Unified Families"]
    S3 --> S4["✅ Stage 4<br/>Studio Settings &<br/>Teacher Self-Setup"]
    S4 --> S5["✅ Stage 5<br/>Billing & Branded<br/>Statements"]
    S5 --> S6["✅ Stage 6<br/>Unified Schedule &<br/>Native Availability"]
    S6 --> S7["✅ Stage 7<br/>Multi-PDF Attachments,<br/>Server AI & Email"]
    S7 --> HERE(["📍 CURRENT POSITION"])
    HERE --> S8["⬜ Stage 8<br/>BACS/Cash & Per-Teacher<br/>GoCardless"]
```

The Multi-Teacher roadmap put the multi-teacher work at roughly **55–60% complete** after Phases 1–3. **Stages 1–7** are now complete; only **Stage 8** (BACS / Cash Payments & Per-Teacher GoCardless) remains.

### 2.1 Mapping from the old roadmaps

| New Stage | Old UI Roadmap | Old Multi-Teacher Roadmap |
| :--- | :--- | :--- |
| Stage 0 ✅ | — | Phases 1, 2, 3 |
| Stage 1 ✅ | UI-1 | 4.2 *(Forgot Password on login)* |
| Stage 2 ✅ | UI-2 | 4.3 *(edit/delete a mistaken lesson)* |
| Stage 3 ✅ | UI-3 | 4.3 *(archive inactive pupils)* |
| Stage 4 ✅ | UI-5 *(⚙️ Studio part)* | 4.1, 4.2 *(Change Password, admin deactivate/reset)* |
| Stage 5 ✅ | UI-5 *(Billing/Statement part)* | 4.3 *(studio name on statements)* |
| Stage 6 ✅ | UI-4 | Phase 5 |
| Stage 7 ✅ | — | Phase 6 |
| Stage 8 | — | Phase 7 |

> [!NOTE]
> **🔍 Opus review — improvement (sequencing):** The old roadmaps ran all UI work first and then Phase 4. That meant `index.html`, `logger.html`, `statement.html` and the settings area would each be rebuilt in UI work and then edited again for Phase 4. Phase 4 items are now paired with the stage that rebuilds the same page.
>
> **🔍 Opus review — improvement (Schedule moved later):** Old step UI-4 (merged Schedule page) was built around the current Google Apps Script calendar bridge, which old Phase 5 replaces. Building it first would mean redoing it. The two are now one stage (Stage 6).
>
> **🔍 Opus review — improvement (Studio setup earlier):** Old Phase 4.1 fixes a real blocker — a new teacher has no billing rates, so every lesson they log is charged **£0.00**. It is now Stage 4, straight after the three core teaching screens, rather than after all UI work.

---

## 3. Target Information Architecture (5 Areas)

```mermaid
flowchart TB
    Login["index.html<br/>(Login + Forgot Password)"] --> Nav

    subgraph Nav["Persistent Sticky Top Navigation Bar (js/nav.js + css/studio.css)"]
        direction LR
        T1["📝 Teach<br/>(logger.html)"]
        T2["👨‍👩‍👧 Families<br/>(families.html)"]
        T3["📅 Schedule<br/>(schedule.html)"]
        T4["💰 Billing<br/>(billing.html -> statement.html)"]
        T5["⚙️ Studio<br/>(Appearance, Studio Setup,<br/>Account, Teachers [Admin])"]
    end

    OldMenu["menu.html"] -.->|"Redirect stub"| T1
    OldOnboard["onboarding.html"] -.->|"Redirect stub"| T2
    OldEdit["edit-details.html"] -.->|"Redirect stub"| T2
    OldAvail["availability.html"] -.->|"Redirect stub"| T3
    OldPlan["plan-tracker.html"] -.->|"Redirect stub"| T3
```

**Bookmark safety:** Old filenames (`menu.html`, `onboarding.html`, `edit-details.html`, `availability.html`, `plan-tracker.html`) keep working by redirecting to the new screens, so saved tablet home-screen icons and bookmarks never break.

> [!NOTE]
> **🔍 Opus review — correction:** The site is hosted on GitHub Pages, which cannot do server-side redirects. Each old file must become a small HTML page with a `<meta http-equiv="refresh">` plus a JavaScript `location.replace()` fallback. The old roadmap promised to "preserve query parameters", but none of the old pages use any (only `statement.html?customerId=` does, and it is not being renamed). What actually needs defining is the **new** deep-link format, e.g. `families.html?customerId=…&pupilId=…`, used by the Schedule page (Stage 6) and the Teach view.

---

## 4. Completed Work

### ✅ Stage 0 — Multi-Tenancy, Branding & Admin Onboarding *(old Phases 1–3)*

**Database multi-tenancy & data privacy (old Phase 1)**
- Created `public.teachers` and `public.teacher_settings`.
- Added `teacher_id` (`DEFAULT current_teacher_id()`) to all 10 tenant tables (`customers`, `pupils`, `lessons`, `locations`, `billing_rates`, `attendance_rules`, `mandates`, `payments`, `unavailable_periods`, `teacher_settings`).
- Enforced Row-Level Security (`teacher_id = current_teacher_id()`) on all tenant tables and `security_invoker = true` on `public.customer_balances`.
- Added composite same-teacher foreign keys (`(teacher_id, ...)`) to prevent cross-teacher references, and updated `calculate_lesson_fee()` to resolve rules and rates per teacher.

**Per-teacher branding & email identity (old Phase 2)**
- Built `js/theme.js` and `customize.html`: Studio Display Name, 11 theme presets, colour/font overrides, personal banner emoji pools, and `reply_to_email`.
- `logger.html` EmailJS sends lesson notes using each teacher's `studio_name` (`from_name`) and `reply_to_email`.

**Admin teacher onboarding & starter seeding (old Phase 3)**
- Built `admin-teachers.html` (linked from `menu.html` for active admins only) and the `admin-create-teacher` Supabase Edge Function.
- Added `on_auth_user_created`, `trg_seed_new_teacher_defaults` (seeds `Studio`/`Online` locations, 3 attendance rules, default theme settings), and `trg_guard_teacher_privileged_fields`.

---

## 5. Remaining Stages

### ✅ Stage 1 — Design System, Top Navigation & Login *(Completed)*
*Old: UI-1 + Phase 4.2 (Forgot Password)*

- [x] **1.1 Shared stylesheet `css/studio.css`:**
  - Replaces separate inline chrome styles with one token-based stylesheet using the `js/theme.js` CSS variables (`--tuxedo-black`, `--nature-green`, `--wood`, `--bg`, `--text`, `--font-heading`, `--font-body`).
  - Modern cards, consistent form controls (`44px` minimum tap height), visible `:focus-visible` keyboard focus rings, status pills, responsive 2-column grid, and print-safe rules.

  > [!NOTE]
  > **🔍 Opus review — addition:** Christmas mode in `js/theme.js` styles specific class names: `.card`, `.menu-card`, `.form-card`, `.statement-card`, `.login-card`. The new stylesheet must **keep these class names** (or update the selectors in `theme.js` in the same change); otherwise the candy-cane borders silently stop working.

- [x] **1.2 Persistent top navigation `js/nav.js`:**
  - **Left:** banner emojis (`[data-banner-emojis]`) + Studio Name (`[data-studio-name]`).
  - **Centre:** **📝 Teach**, **👨‍👩‍👧 Families**, **📅 Schedule**, **💰 Billing**, **⚙️ Studio**, with the active tab highlighted (`aria-current="page"`).
  - **Right:** compact **Log Out**.
  - Wired onto all existing authenticated pages with interim area sub-tabs (*Edit Customer & Pupils / New Customer*, *Plan Tracker / Not Teaching Calendar*, and admin-gated *Appearance / Manage Teachers*) so zero links 404 before Stages 3 and 6 ship `families.html` and `schedule.html`.

  > [!NOTE]
  > **🔍 Opus review — addition:** `menu.html` currently checks `teachers.is_admin` and `is_active` before showing **Manage Teachers**. `js/nav.js` (and the ⚙️ Studio sub-tabs) must run the same check so admin-only options are never shown to ordinary teachers. The server-side check in `admin-teachers.html` must stay as well.
  >
  > **🔍 Opus review — addition (accessibility):** Tabs should show a text label as well as the emoji, use proper `<nav>`/`aria-current="page"` markup, and have a visible keyboard focus outline.

- [x] **1.3 Toast notifications & confirmation modal:** Non-blocking toasts (`StudioUI.showToast`) replace all browser `alert()` calls (4 in `logger.html`, 1 in `index.html`), and `StudioUI.confirmDialog` replaces `confirm()` in `availability.html`.

  > [!NOTE]
  > **🔍 Opus review — improvement:** Toasts are fine for success messages ("Log saved"), but **errors and partial failures** (e.g. "Log saved locally but emails failed") must stay on screen until dismissed. The delete `confirm()` in `availability.html` should become a proper confirmation dialog, not a toast.

- [x] **1.4 Login page (`index.html`):**
  - Restyled login that lands on **📝 Teach** (`logger.html`) instead of `menu.html`.
  - Added **"Forgot Password?"** self-service email reset (`resetPasswordForEmail`) **and** the `PASSWORD_RECOVERY` return-link form (`auth.updateUser({ password })`) *(from old Phase 4.2)*.

  > [!NOTE]
  > **🔍 Opus review — improvement:** "Forgot Password?" was moved here from old Phase 4.2 because this stage already rebuilds `index.html`.

- [x] **1.5 `menu.html` becomes a redirect stub** to `logger.html`.

**Deliverable:** Shared stylesheet, top nav, toast/modal helpers, and new login + password recovery live across the app.

---

### ✅ Stage 2 — Side-by-Side "Teach" Workspace (`logger.html`) *(Completed)*
*Old: UI-2 + Phase 4.3 (edit/delete a mistaken lesson)*

- [x] **2.1 Slim pupil & status bar:**
  - Pupil dropdown and **⚡ Current / Next Slot Quick-Pick** on one row.
  - The two tall *Associated Account* and *Plan & Availability* cards become two colour-coded pills:
    - **Account pill:** e.g. `💰 Settled (£0.00) · Statement ↗` or `💰 Owed: £48.00 · Statement ↗` (opens `statement.html?customerId=...`).
    - **Plan pill:** e.g. `📊 Plan: 14/30 · +3 Buffer` (red/amber/green).
- [x] **2.2 Left column — pinned previous lessons:**
  - Stays visible beside the form on desktop and landscape tablet (collapsible drawer on narrow portrait screens).
  - Clear distinction between 🔒 *Private Notes*, ✉️ *Sent Feedback*, cancellation notices and 📎 *Attachments*.
- [x] **2.3 Right column — today's lesson form:**
  - Segmented toggle: **`Present` | `Cancelled / Missed`**.
  - Compact row for `Date & Time`, `Duration`, `Location`.
  - Inline **✨ Next-Lesson & Unavailability Note** card with 1-tap **`+ Insert into Feedback`**.
  - **Smart PAYG nudge:** a small badge by the PAYG checkbox when the pupil has no annual plan (`plan_lessons` empty) or has used it up (`taken >= plan_lessons`).

  > [!NOTE]
  > **🔍 Opus review — correction:** The old roadmap promised "zero scroll". The form holds date, duration, location, the next-lesson note, feedback, private notes, attachments and PAYG, so it will not fit beside the history column on a portrait tablet and is tight on landscape. The target is now: **side-by-side at ≥ 1024px wide, aiming for no scrolling at 1280×800 and above; stacked with a collapsible history drawer below 1024px.**

- [x] **2.4 Edit / delete a mistakenly logged lesson** from the pinned history *(from old Phase 4.3)*.

  > [!NOTE]
  > **🔍 Opus review — improvement:** Moved here from old Phase 4.3 because the lesson history list is being rebuilt in this stage anyway. Editing a lesson must re-run `calculate_lesson_fee()` and must not silently change a lesson that has already been charged via PAYG (when `payg_status = 'Requested'`, lock deletion and fee-bearing fields so the database ledger cannot drift from GoCardless).

**Deliverable:** Lesson logging with previous notes pinned beside the form from the start of every lesson.

> [!WARNING]
> **🔍 Opus review — addition:** `logger.html` is the largest page (987 lines) and is used in every lesson. Ship this stage behind a short manual test checklist (log present lesson, log cancellation, PAYG flag, attachment upload, AI note, email send, quick-pick) before merging to `main`, since GitHub Pages deploys immediately.

---

### ✅ Stage 3 — Unified "Families" Workspace *(Completed)*
*Old: UI-3 + Phase 4.3 (archive inactive pupils)*

- [x] **3.1 Two-pane master-detail layout (`families.html`)**, merging `onboarding.html` + `edit-details.html`:
  - **Left pane:** instant search (`Search parent or pupil...`), **`+ New Family`** button, and a list of families showing each pupil and their weekly slot.
  - **Right pane:** edit parent/biller details (including GoCardless ID) and all pupil cards, with an inline **`+ Add Sibling / Student`** button. **`+ New Family`** opens a blank parent + multi-student form in the same pane.
- [x] **3.2 Archive inactive pupils** (`is_active` on `pupils`) so former students drop out of daily logging and plan tracking while their billing history is kept *(from old Phase 4.3)*. Add a "Show archived" filter to the family list.

  > [!NOTE]
  > **🔍 Opus review — improvement:** Moved here from old Phase 4.3 because the Families screen is where pupils are edited. Needs a database migration (`pupils.is_active boolean not null default true`) and the Teach and Schedule pupil lists must filter on it.

- [x] **3.3 Deep-link support:** `families.html?customerId=…&pupilId=…` opens straight to that family/pupil.
- [x] **3.4 Redirect stubs** for `onboarding.html` and `edit-details.html`.

**Deliverable:** One Families screen; old URLs still work.

---

### ✅ Stage 4 — ⚙️ Studio Settings & Teacher Self-Setup *(Completed)*
*Old: UI-5 (Studio area) + Phase 4.1 + Phase 4.2*

Lets a newly created independent teacher set up their business and manage their account without manual SQL edits. Everything sits under sub-tabs in **⚙️ Studio**, so no new top-level tabs are needed.

- [x] **4.1 Appearance tab** — `customize.html` restyled with `css/studio.css`.
- [x] **4.2 Studio Setup tab** *(old Phase 4.1)*:
  - Manage **Teaching Locations** (add, rename, or soft-retire via `is_active = false` so historical lessons with `NO ACTION` foreign keys stay intact).
  - Manage **Hourly Billing Rates** per location with `effective_from` dates (fixes the blocker where new teachers have no rates and every lesson is charged `£0.00`).
  - Manage **Attendance & Cancellation Rules** (add/edit labels, toggle `bill = true/false`, soft-retire rules referenced by past lessons).
- [x] **4.3 Account tab** *(old Phase 4.2)* — **Change Password**, so new teachers can replace their temporary onboarding password.
- [x] **4.4 Teachers tab [Admin only]** — `admin-teachers.html` restyled, plus an admin update policy/function (`admin-manage-teacher`) so admins can **deactivate/reactivate** teachers (`is_active`) or trigger password resets *(old Phase 4.2)*.

**Deliverable:** A new teacher can be fully set up and billing correctly with no SQL.

---

### ✅ Stage 5 — Billing & Branded Statements *(Completed)*
*Old: UI-5 (Billing/Statement part) + Phase 4.3 (studio name on statements)*

- [x] **5.1** Apply `css/studio.css` and the top nav to `billing.html`.
- [x] **5.2** Restyle `statement.html` while keeping clean `@media print` output (the only print stylesheet in the app today).
- [x] **5.3** Show the teacher's `studio_name` (`data-studio-name`) on printed statements *(old Phase 4.3)*.

**Deliverable:** Billing and statements match the new design and carry each teacher's studio name.

---

### ✅ Stage 6 — Unified "Schedule" Workspace & Native Availability *(Completed)*
*Old: UI-4 + Phase 5*

- [x] **6.1 Database-first "Not Teaching" periods** *(old Phase 5.1)*: creating, editing and deleting `public.unavailable_periods` writes **directly to Supabase** by default, so every teacher's calendar, plan tracker and logger slot counter works with zero external setup.
- [x] **6.2 Optional Google Calendar / multi-teacher invite sync** *(old Phase 5.2)*:
  - Kept the Google Calendar Apps Script bridge as an **optional** integration when a teacher has `calendar_api_secret` configured (passing optional `google_calendar_id` for per-teacher secondary calendars under `thepricestudio@`), instead of erroring when it is missing.
  - Added a **Calendar Invite Shortcut** card with 1-click **Copy Address** and **Download Phone Contact (`.vcf`)** plus `provision_calendar` support for new teachers.
- [x] **6.3 Single Schedule screen (`schedule.html`)**, merging `plan-tracker.html` + `availability.html`:
  - Plan vs. Availability tracker for the academic year (1 August to the following 1 August) and "Not Teaching" periods on one screen (side-by-side on desktop, sub-tabs on tablet).
  - Adding, editing or deleting a holiday immediately recalculates every plan pupil's remaining slots and buffer badges.
  - Clicking a pupil with `Set Day & Time` deep-links to that pupil in **Families** (Stage 3.3).

  > [!NOTE]
  > **🔍 Opus review — correction:** The old UI roadmap promised "live" recalculation, but today `availability.html` saves holidays by posting to a Google Apps Script, which updates Google Calendar, which then writes to the database. Live updates are only realistic once 6.1 makes Supabase the primary store. If the optional Google sync is on, the page should show a "syncing…" state until the bridge confirms.
  >
  > **🔍 Opus review — clarification:** The old roadmap wrote the tracker period as "`1 Aug – 1 Aug`", which was ambiguous; it means one academic year, 1 August to the following 1 August.

- [x] **6.4 Redirect stubs** for `plan-tracker.html` and `availability.html`.

**Deliverable:** One Schedule screen that works for every teacher without the founder's Google Calendar.

---

### ✅ Stage 7 — Multi-PDF Attachments, Server-Side AI Notes & Email *(Completed)*
*Old: Phase 6 (revised after teacher attachment interview)*

Keeps `thepricestudio@gmail.com` as the dedicated studio tool account (15 GB free Google Drive storage), upgrades the attachment workflow for multiple printable sheet-music PDFs, and removes browser-exposed AI API keys.

- [x] **7.1 Multi-PDF lesson attachments on `thepricestudio@` Google Drive:**
  - Added `public.lessons.attachments jsonb NOT NULL DEFAULT '[]'::jsonb` (`CHECK (jsonb_typeof(attachments) = 'array')`) storing `[{ name, url, download_url }]` per lesson (keeping legacy `lessons.file_upload` links working untouched).
  - Upgraded the attachment UI in `logger.html`:
    - **Multi-select & queue:** select multiple PDFs/scans at once (or add files one by one) with removable filename/size chips before saving.
    - **Drag & drop:** drag multiple PDFs straight from a printer's scan folder onto the Teach form.
    - **Direct download-for-printing links:** displays every attached PDF by filename with `View` and `⬇ Print/Download` (`uc?export=download`) chips in Previous Lessons and formats clean numbered download links in the lesson recap email.
- [x] **7.2 Server-side Gemini note helper:** moved the Gemini `generateContent` call in `logger.html` behind an authenticated Edge Function (`generate-lesson-note`) using a server-side Gemini key. Every active teacher gets AI next-lesson notes on day 1 with no API key exposed in the browser.
- [x] **7.3 Transactional email review:** kept EmailJS (per-teacher `from_name` and `reply_to` via `thepricestudio@`) with cleaner attachment formatting and separated PAYG notices; move to Resend/Postmark later only if multi-teacher email volume approaches the 200/month free tier.

---

### ✅ Stage 8 — BACS / Cash Payments & Per-Teacher GoCardless *(Completed)*
*Old: Phase 7*

Lets every teacher track balances accurately whether they collect via GoCardless, manual BACS/Cash, or both.

- [x] **8.1 Manual BACS & Cash payment entry:**
  - Extended `public.payments` with `payment_method` (`'gocardless'`, `'bacs'`, `'cash'`, `'other'`, default `'gocardless'`) and `customer_id uuid` (composite FK `(teacher_id, customer_id)` → `customers(teacher_id, id)`, backfilled from `mandates.customer` for all existing GoCardless rows) plus manual-only write RLS policies so browser clients can never modify GoCardless rows.
  - Updated `public.customer_balances` (`LEFT JOIN mandates` + `COALESCE(p.customer_id, m.customer)`) and `statement.html` so both GoCardless Direct Debits and manual BACS/Cash/Other payments update live balances immediately and display clear method labels (`Direct Debit`, `Payment Received (BACS)`, `Payment Received (Cash)`, `Payment Received (Other)`).
  - Added **+ Record BACS / Cash Payment** modals on `billing.html` and `statement.html`, plus inline Edit/Delete for manual entries on `statement.html` (hidden on print).
- [x] **8.2 Per-teacher GoCardless:**
  - Created server-only `public.teacher_integrations` table (RLS enabled, grants revoked from `anon`/`authenticated`) storing each teacher's GoCardless access token, environment (`live`/`sandbox`), connection mode (`token`/`oauth`), organisation name, and last sync status/timestamp.
  - Deployed authenticated Edge Function `manage-gocardless-connection` supporting live token validation, full one-click GoCardless Partner OAuth (`oauth_start` / `oauth_complete`), status (including automatic legacy studio-secret detection for Joanna), and disconnect, wired into **⚙️ Studio → Studio Setup**.
  - Replaced global `customers_gocardless_id_key` with per-teacher `UNIQUE (teacher_id, gocardless_id)`.
  - Upgraded `sync_payments.py` to loop over **all active teachers with a connected GoCardless integration** (with automatic fallback to `GOCARDLESS_TOKEN` for Joanna), isolating errors per teacher and populating `customer_id` and `payment_method = 'gocardless'`.
  - Hid GoCardless-only prompts ("Missing GoCardless Profiles", "No GC Profile" badges, "Missing GC" filter on Billing, and "Flag as PAYG" on Teach) for teachers who have not connected GoCardless.

---

## 6. Ways of Working

> [!NOTE]
> **🔍 Opus review — additions:** These process points were not in either earlier roadmap.

1. **Update docs every stage, not just at the end.** The old UI roadmap only updated `docs/FRONTEND_GUIDE.md` in its final step, leaving it out of date for most of the work. Each stage's PR should update `FRONTEND_GUIDE.md` (and `DATABASE.md` for any migration) and tick its boxes here.
2. **Manual test checklist per stage.** There are no automated tests and GitHub Pages deploys `main` immediately. Each stage PR should list the flows it was manually tested on, on both a desktop browser and a tablet-sized window.
3. **One stage per PR (or smaller).** Keeps reviews manageable and makes it easy to roll back a single change.

---

## 7. Summary of Opus Review Changes

| # | Type | Change | Where |
| :--- | :--- | :--- | :--- |
| 1 | Improvement | Merged the two roadmaps into one staged plan so each page is rebuilt once. | Whole document |
| 2 | Improvement | Moved Studio Setup (locations, rates, rules) to Stage 4 because new teachers are currently billed £0.00. | §2, Stage 4 |
| 3 | Improvement | Combined the Schedule page with native availability (old UI-4 + Phase 5) to avoid building on the Apps Script bridge and then redoing it. | §2, Stage 6 |
| 4 | Improvement | Paired Phase 4 items with matching UI stages: Forgot Password → Stage 1, edit/delete lesson → Stage 2, archive pupils → Stage 3, statement studio name → Stage 5. | Stages 1, 2, 3, 5 |
| 5 | Correction | Page widths: not all pages are 550–650px (`plan-tracker` 960, `statement` 800, `customize` 780). | §1.2 |
| 6 | Correction | GitHub Pages cannot server-redirect; old pages need HTML/JS redirect stubs. Query-parameter preservation was moot; new deep-link format defined instead. | §3, Stage 3.3 |
| 7 | Correction | "Zero scroll" replaced with realistic breakpoints (side-by-side ≥ 1024px). | Stage 2 |
| 8 | Correction | "Live" holiday recalculation depends on database-first availability, not the current Apps Script round trip. | Stage 6 |
| 9 | Clarification | "1 Aug – 1 Aug" reworded as one academic year. | Stage 6 |
| 10 | Addition | Keep Christmas-mode class names (`.card`, `.form-card`, etc.) or update `theme.js` at the same time. | Stage 1.1 |
| 11 | Addition | `js/nav.js` must repeat the admin check from `menu.html`. | Stage 1.2 |
| 12 | Addition | Accessibility requirements for the nav (text labels, `aria-current`, focus outline). | Stage 1.2 |
| 13 | Improvement | Errors/partial failures must not auto-dismiss; delete confirmation stays a dialog. | Stage 1.3 |
| 14 | Addition | Editing a lesson must re-run fee calculation and protect PAYG-charged lessons. | Stage 2.4 |
| 15 | Addition | Manual test checklist before shipping the Teach view. | Stage 2 |
| 16 | Addition | `pupils.is_active` migration and filtering in Teach/Schedule. | Stage 3.2 |
| 17 | Addition | Docs updated every stage, manual test list per PR, one stage per PR. | §6 |
| 18 | Addition | Checkbox tracking for every UI item (the old UI roadmap had none). | Stages 1–6 |
