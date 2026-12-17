# Frontend Application Guide

The frontend is a static multi-page web application served directly from the repository root via GitHub Pages. Every page uses vanilla HTML5, CSS custom properties, and ES2020+ JavaScript with `@supabase/supabase-js@2` loaded from jsDelivr.

---

## 1. Shared Design System (`css/`) & JavaScript Modules (`js/`)

Every authenticated page loads `<link rel="stylesheet" href="css/studio.css">` and four scripts in `<head>` in this order:
1. `js/supabase-config.js`
2. `js/bouncer.js` *(omitted on `index.html`)*
3. `js/nav.js`
4. `js/theme.js`

### 1.1 `css/studio.css`
Token-driven shared stylesheet using the CSS custom properties set by `js/theme.js`:
- **Navigation & Accessibility:** Full-bleed sticky top navigation bar (`.studio-topbar`), centered section sub-tab bars (`.subtab-bar`), `44px` minimum touch target heights for tablet use, and visible `:focus-visible` keyboard focus rings.
- **Responsive Layout & Print Safety:** Provides `.page-shell` (`max-width: 1120px`), 2-column grid utilities (`>= 1024px`), status pills, toast notifications, modal confirmation dialogs, and `@media print` rules hiding navigation/chrome on printed statements.
- **Festive Compatibility:** Preserves `.card`, `.menu-card`, `.form-card`, `.statement-card`, and `.login-card` class names and offsets `.studio-topbar` below `#xmas-lights-bar` when `body.xmas-mode` is active.

### 1.2 `js/supabase-config.js`
Initialises the shared Supabase client using the project URL and publishable (`anon`) key and attaches it to `window.supabaseClient` to avoid global variable collisions.

### 1.3 `js/bouncer.js`
Runs `checkAuth()` immediately upon script load:
- Calls `window.supabaseClient.auth.getSession()`.
- Redirects unauthenticated visitors to `index.html`.

### 1.4 `js/nav.js` (`window.StudioUI`)
Injects shared navigation chrome and provides non-blocking UI feedback helpers across all pages:
- **Sticky 5-Tab Top Bar (`injectTopBar()`):**
  - **Left:** Personal banner emojis (`[data-banner-emojis]`) + Studio Display Name (`[data-studio-name]`) linking to `logger.html`.
  - **Centre (`<nav aria-label="Main Navigation">`):** **📝 Teach** (`logger.html`), **👨‍👩‍👧 Families** (`edit-details.html` until Stage 3 consolidates `families.html`), **📅 Schedule** (`plan-tracker.html` until Stage 6 consolidates `schedule.html`), **💰 Billing** (`billing.html`), and **⚙️ Studio** (`customize.html`), marking the active area with `aria-current="page"`.
  - **Right:** **Log Out** button (`supabaseClient.auth.signOut()` → `index.html`).
- **Contextual Section Sub-Tabs:**
  - On `edit-details.html` / `onboarding.html`: switches between *Edit Customer & Pupils* and *New Customer / Add Sibling*.
  - On `plan-tracker.html` / `availability.html`: switches between *Plan & Availability Tracker* and *Not Teaching Calendar*.
  - On `customize.html` / `admin-teachers.html`: queries `public.teachers` (`is_admin = true` and `is_active = true`) via `isCurrentUserActiveAdmin()` before revealing the *Manage Teachers* sub-tab.
- **Toast Notifications (`StudioUI.showToast(message, type, options)`):**
  - `'success'` / `'info'` (`role="status"`): auto-dismisses after 4 seconds (with a manual `×` close button).
  - `'error'` / `'warn'` (`role="alert"`): stays on screen permanently until dismissed so errors and partial failures (such as lesson saved to DB while EmailJS delivery failed) are never missed.
- **Confirmation Modal (`StudioUI.confirmDialog(options)`):** Accessible `role="dialog"` `aria-modal="true"` replacement for native `window.confirm()`, supporting Escape key dismissal and focus restoration.

### 1.5 `js/theme.js` (`window.StudioTheme`)
Provides flash-minimised per-teacher studio theming across all pages:
- **Caching Strategy:** Checks `localStorage` under `studio_theme_v1_<auth_user_id>` first for instant application, then fetches the latest rows from `public.teacher_settings` and refreshes the cache. Falls back to the `tuxedo_woodland` preset when logged out or unconfigured.
- **CSS Custom Properties Driven:**
  - `--tuxedo-black` (`theme_primary`)
  - `--nature-green` (`theme_secondary`)
  - `--wood` (`theme_accent`)
  - `--bg` (`theme_bg`)
  - `--text` (`theme_text`)
  - `--font-heading` (`theme_font_heading`)
  - `--font-body` (`theme_font_body`)
- **Declarative DOM Hooks:**
  - `[data-studio-name]`: Replaces element text with the teacher's `studio_name`.
  - `[data-banner-emojis]`: Renders the page's fixed `data-functional-emoji` (e.g. `📝`, `💰`, `🗓️`) followed by `data-random-count` random picks from the teacher's personal emoji pool (`theme_emojis`).
- **11 Built-In Theme Presets:** `tuxedo_woodland`, `carnegie_gold`, `swiss_bauhaus`, `bubblegum_lavender`, `vinyl_retro`, `royal_opera`, `cobalt_blueprint`, `espresso_parchment`, `mint_tangerine`, `pure_monochrome`, and `festive_holly`.
- **Festive FX Engine:** Automatically activates when `festive_holly` (or `🎄` / `🎅` in `theme_emojis`) is active—adding candy-cane card borders, twinkling fairy lights, animated snowfall and flying sleighs (hidden in `@media print`), and a Web Audio API polyphonic *Jingle Bells* phrase player on button clicks with a persistent mute toggle (`localStorage.studio_christmas_muted`).

---

## 2. Page-by-Page Functional Reference

### 2.1 `index.html` — Sign In & Password Recovery
- **Purpose:** Email/password authentication and self-service password reset entry point (`data-no-nav="true"`).
- **Three Views:**
  1. **Sign In:** Calls `supabaseClient.auth.signInWithPassword({ email, password })` and lands directly on **📝 Teach** (`logger.html`), redirecting immediately if an active non-recovery session already exists.
  2. **Forgot Password:** Calls `supabaseClient.auth.resetPasswordForEmail(email, { redirectTo })` pointing back to `index.html`.
  3. **Choose New Password (`PASSWORD_RECOVERY`):** Captures `type=recovery` in the URL before hash parsing and listens for Supabase's `PASSWORD_RECOVERY` auth state event, suppressing auto-redirect to `logger.html` until the user submits a validated new password (8+ characters) via `supabaseClient.auth.updateUser({ password })`.

### 2.2 `menu.html` — Legacy Menu Redirect Stub
- **Purpose:** Bookmark-safe HTML `<meta http-equiv="refresh">` + `window.location.replace('logger.html')` redirect stub preserving saved tablet home-screen shortcuts after the move to the persistent top navigation bar.

### 2.3 `logger.html` — Side-by-Side "Teach" Workspace
The core daily operational workspace for teachers (`data-active-tab="teach" data-full-bleed="true"`).
- **Slim Pupil & Status Bar:**
  - **Student Picker & Quick-Pick:** Pupil dropdown (showing normal weekly day/time) paired with the one-click **⚡ Current / Next Slot Quick-Pick** button (scans 15 minutes ago to 14 days ahead, excluding `unavailable_periods`, with a 5-minute early grace period). Supports optional `?pupilId=` deep-linking.
  - **Compact Status Pills:** Colour-coded **Account Balance pill** (`💰 Settled (£0.00)`, `💰 Credit`, or `💰 Owed` → opens `statement.html?customerId=<uuid>`) and **Plan & Buffer pill** (`📊 Plan: taken/total · +N Buffer`, `Exact Fit`, `Short`, or `Ad-hoc` → links to `plan-tracker.html` / `edit-details.html`).
- **Two-Column Responsive Layout (`.split-teach`):**
  - **Desktop & Landscape Tablet (`>= 1024px`):** Side-by-side workspace with **Previous Lessons** pinned sticky on the left and **Today's Lesson** on the right (fitting above the fold at `1280×800`).
  - **Portrait Tablet & Mobile (`< 1024px`):** Single-column stack where **Previous Lessons** collapses into a 1-tap expandable drawer (`Show History (N) ▾`) so Today's Lesson form stays immediately accessible.
- **Left Column — Pinned Previous Lessons & Edit / Delete:**
  - Displays up to 6 most recent lessons from `public.lessons` with distinct visual blocks for **🔒 Private Notes**, **✉️ Sent Feedback**, **Cancelled** notices, **📎 Attachments**, computed `£lesson_fee`, and `PAYG` / `🔒 PAYG Charged` badges.
  - **Edit Modal & Delete Confirmation:** Teachers can fix or remove a mistakenly logged lesson directly from the history list (`lessons` `UPDATE`/`DELETE` via RLS). Updating automatically re-runs Postgres `calculate_lesson_fee()`, refreshes the balance/plan pills, and does not re-send emails.
  - **PAYG Lock Guardrail:** When `payg_status = 'Requested'` (or `payg_id` is present), deletion is disabled and the Edit modal locks all fee-bearing fields (`created_at`, `attendance`, `location_id`, `duration`, `payg`) while still permitting Private Notes / Feedback updates so the database ledger cannot drift from GoCardless.
- **Right Column — Today's Lesson Form:**
  - **Segmented Attendance Toggle:** `✓ Present` | `✕ Cancelled / Missed` backed by `attendance_rules` (with a Cancellation/Absence Type selector showing `Billable` vs `No charge` when cancelled/missed).
  - **Compact Metadata Row:** `Date & Time`, `Location`, and `Duration (mins)` on one row.
  - **Inline AI Schedule Note:** Computes future-dated cancellations (checking scheduled `created_at` first), overlapping `unavailable_periods` in the next 30 days, and the next unblocked lesson date/time; calls the authenticated server-side **`generate-lesson-note`** Supabase Edge Function (with deterministic `buildFallbackNote()` fallback) so every teacher gets AI notes with no API key exposed in the browser. Includes 1-tap **`+ Insert into Feedback`** and **`↻`** regenerate buttons.
  - **Multi-PDF Attachments & Smart PAYG Controls:** Drag-and-drop attachment drop zone supporting multiple PDFs/scans (`<input type="file" multiple>`) with removable filename/size chips, plus a **Flag as PAYG** pill (shown only when `attendance_rules.bill === true`) displaying a non-intrusive nudge badge (`Plan Full (X/Y)` or `No Annual Plan`) without auto-checking.
- **Save Pipeline (`saveLesson()`):**
  1. If present and one or more files are queued, uploads each file sequentially to the `thepricestudio@` Google Drive Apps Script web app, recording `{ name, url, download_url }` (with direct `uc?export=download` printable PDF links) in `lessons.attachments` and the first URL in `lessons.file_upload`.
  2. Inserts the row into `public.lessons` (where Postgres trigger `calculate_lesson_fee()` computes and returns `lesson_fee`).
  3. Dispatches emails through EmailJS (`@emailjs/browser@4`) with `from_name = studio_name` and `reply_to = reply_to_email` inside a dedicated `try/catch` so a saved lesson whose email fails surfaces a persistent warning toast (`'warn'`).
     - Formats all attached PDFs cleanly with filenames, **Download to print** links, and **View online** links.
     - Sends lesson feedback/attachments to `pupil.email` when present and content/files exist.
     - When `payg = true`, appends a visually separated `Account Note` stating the computed `£lesson_fee` that will be requested via GoCardless Direct Debit and sends it to `customers.email` (deduplicating automatically when parent and pupil share the same email address).

### 2.4 `billing.html` — Billing Dashboard
- **Purpose:** Studio-wide overview of customer balances, manual BACS/Cash payment entry, and GoCardless linkage health (`data-active-tab="billing" data-full-bleed="true"`).
- **Behaviour:**
  - Queries `customer_balances`, `customers`, active `pupils` (`is_active = true`), and `manage-gocardless-connection` (`status`) in parallel.
  - Filters to active accounts (at least one active pupil or a non-zero `current_balance_owed`).
  - Displays a 4-card KPI summary strip (**Owed to You** with count of owing accounts, **In Credit (You Owe)** with count of accounts in credit, **Overall Balance** showing the net position, and **Active Accounts** with settled count), instant search, and filter tabs (`All`, `Owed`, `In Credit`, plus `Missing GC` when GoCardless is connected).
  - **Record BACS / Cash Payment Modal:** Lets any teacher record a manual BACS, Cash, or Other payment (`id = 'MAN_...'`, `status = 'confirmed'`, `mandate = NULL`), immediately updating live balances and statements.
  - **Fixed-Cost Session Modal (`js/fixed-cost-modal.js`):** Accessible from both **Billing** and **Teach** (once a student is selected) for rare taxable teaching/accompanying services (`Exam Accompaniment`, `Exam Rehearsal`, `Additional Coaching`). Defaults to GoCardless PAYG when connected (uncheckable to add to account balance only), never consumes annual payment-plan lessons, and always sends a confirmation email to the family via EmailJS.
  - **BACS-Only Clean Mode:** For teachers who have not connected GoCardless, automatically hides the **Missing GoCardless Profiles** alert card, **No GC Profile** badges, and **Missing GC** filter tab.
  - Lists active accounts ordered from highest amount owed to highest credit, with quick links to **Family** (`families.html?customerId=<uuid>`) and **View Statement** (`statement.html?customerId=<uuid>`).

### 2.5 `statement.html` — Branded Customer Statement of Account
- **Purpose:** Print-optimised (`@media print`) chronological ledger for a single customer (`?customerId=<uuid>`), branded with the teacher's `studio_name` (`data-studio-name`).
- **Behaviour:**
  - Combines `customers.starting_balance` (if non-zero, rendered as `Opening Balance`), all `lessons` across the customer's `pupils` (highlighting `Missed` lessons with a badge), and all `payments` matching `customer_id = CUSTOMER_ID` with status in `['pending_submission', 'submitted', 'confirmed', 'paid_out']` (net of `amount_refunded`).
  - Labels each payment clearly by method (`Direct Debit`, `Direct Debit (Pending)`, `Payment Received (BACS)`, `Payment Received (Cash)`, `Payment Received (Other)`) along with any optional manual reference note.
  - Includes a **+ Record BACS / Cash** button in the top controls (pre-bound to the family) and inline **Edit** / **Delete** buttons (`.no-print`) on manual payment rows only — GoCardless Direct Debit rows remain read-only.
  - Sorts chronologically with UK dates (`en-GB`), computes a running balance column and final summary box (`Owed` in red, `Credit` or `£0.00` in green), updates `document.title` to `Statement — <Customer Name>`, and strips top navigation, action buttons, emojis, and Festive decorative layers during `@media print`.

### 2.6 `families.html` — Unified Families Workspace (Master-Detail)
- **Purpose:** Merges customer onboarding, family/pupil editing, sibling management, and student archiving into a single responsive two-pane workspace (`data-active-tab="families" data-full-bleed="true"`).
- **Left Pane (Family Directory):**
  - Instant search across parent names, emails, phone numbers, and student names.
  - **`+ New Family`** button and a **"Show archived"** toggle (hides archived-only families and archived student chips by default).
  - Shows each family's GoCardless linkage badge (`GC` / `No GC`) and each student's normal weekly slot.
- **Right Pane (Edit Family / New Family):**
  - **Edit Family:** Updates `public.customers` (including manual `gocardless_id` override) and all associated `public.pupils` cards in one save, with an inline **`+ Add Sibling / Student`** button, quick **`💰 Statement ↗`** and **`📝 Teach ↗`** links, and **Archive / Restore** controls (`pupils.is_active`, confirmed via `StudioUI.confirmDialog`) that keep full lesson/billing history intact while removing archived pupils from Teach, Plan Tracker, and settled Billing lists.
  - **New Family:** Inline form capturing First Name, Last Name, Email, Phone Number, Starting Balance (£), and one or more students (blank student emails default to the parent's email).
- **Deep-Link Support:**
  - `families.html?customerId=<uuid>` opens directly to that family.
  - `families.html?pupilId=<id>` opens that student's family (enabling "Show archived" if needed) and highlights/scrolls to their card.
  - `families.html?new=1` opens directly in **New Family** mode.

### 2.7 `onboarding.html` & `edit-details.html` — Legacy Redirect Stubs
- **Purpose:** Bookmark-safe HTML `<meta http-equiv="refresh">` + `window.location.replace(...)` stubs forwarding `onboarding.html` → `families.html?new=1` and `edit-details.html` → `families.html` so saved shortcuts never break.

### 2.8 `schedule.html` — Unified Schedule Workspace (Plan Tracker + Not Teaching)
- **Purpose:** Merges the academic-year Payment Plan vs. Availability Tracker and the "Not Teaching" calendar onto one screen (`data-active-tab="schedule" data-full-bleed="true"`).
- **Layout:** Side-by-side (`.split-schedule`) at `>= 1024px`; segmented mobile/tablet switcher (`📊 Plan Tracker` | `🗓️ Not Teaching`) below `1024px` (honours `?tab=availability`).
- **Plan vs. Availability Tracker (Left Pane):**
  - Covers one academic year (**1 August to the following 1 August**) for all active plan pupils (`is_active = true`, `plan_lessons IS NOT NULL`), calculating `Taken`, `Needed`, `Available Slots` (excluding `unavailable_periods`), and `Buffer`, sorted most urgent first with filter tabs (`All Plan Pupils`, `Shortfalls & Tight`, `Missing Day/Time`).
  - Clicking a pupil name or `Set Day & Time ↗` deep-links straight to `families.html?pupilId=<id>`.
- **Not Teaching Periods & Calendar Invite Shortcut (Right Pane):**
  - **Database-first default:** Writes directly to `public.unavailable_periods` via Supabase RLS whenever `calendar_api_secret` is not set, immediately recalculating every pupil's remaining slots and buffers.
  - **Optional two-way Google Calendar sync:** When `calendar_api_secret` is present in `teacher_settings`, routes `create` / `update` / `delete` through the `thepricestudio@` Apps Script bridge (passing optional `google_calendar_id` for per-teacher secondary calendars) and live-recalculates the Plan Tracker once confirmed.
  - **Calendar Invite Contact Card:** When `google_calendar_id` is configured, displays the teacher's private `c_...@group.calendar.google.com` invite address with **Copy Address** and **Download Phone Contact (`.vcf`)** buttons so teachers can invite their busy calendar straight from Apple/Google/Outlook Calendar. Includes a collapsible configuration panel to save a Calendar ID or trigger `provision_calendar`.

### 2.9 `plan-tracker.html` & `availability.html` — Legacy Redirect Stubs
- **Purpose:** Bookmark-safe HTML `<meta http-equiv="refresh">` + `window.location.replace(...)` stubs forwarding `plan-tracker.html` → `schedule.html` and `availability.html` → `schedule.html?tab=availability`.

### 2.10 `customize.html` — Studio Appearance (`⚙️ Studio → Appearance`)
- **Purpose:** Live-preview theme and studio identity editor (`data-active-tab="studio" data-full-bleed="true"`).
- **Behaviour:** Lets each teacher pick from the 11 presets, customise studio name, 5 colour pickers, heading/body Google Fonts, 2–6 personal banner emojis, and `reply_to_email`. Upserts changes to `public.teacher_settings` (`onConflict: 'teacher_id,key'`), updates `localStorage`, and confirms with `StudioUI.showToast`.

### 2.11 `studio-setup.html` — Studio Setup (`⚙️ Studio → Studio Setup`)
- **Purpose:** Self-service business configuration for independent teachers so new accounts can bill accurately with zero SQL.
- **Behaviour:**
  - Displays a top warning banner if any active teaching location has no effective hourly billing rate yet (`£0.00` guard).
  - **1. Teaching Locations & Rates (`public.locations` + `public.billing_rates`):** Unified section where each location shows its name and current hourly rate inline, adding a new location sets its hourly rate in one step, and each location has a collapsible rate history / scheduled rate-change panel (plus soft-retire/restore).
  - **2. Attendance & Cancellation Rules (`public.attendance_rules`):** Add, rename, toggle `bill = true/false`, and soft-retire/restore rules (preserving historical lessons).
  - **3. GoCardless Direct Debit (`manage-gocardless-connection`):** Optional self-service Direct Debit integration showing connection status, masked token hint, last nightly sync timestamp/result, one-click **Connect with GoCardless ↗** Partner OAuth flow (when server OAuth credentials are configured), guided Read/Write API token connection (with live verification before saving), and **Disconnect**. Teachers using BACS/Cash only can leave it disconnected.

### 2.12 `account.html` — Teacher Account (`⚙️ Studio → Account`)
- **Purpose:** Self-service profile & password management (`data-active-tab="studio" data-full-bleed="true"`).
- **Behaviour:** Shows email, role, and status; lets teachers update their `public.teachers.display_name` and change their password via `supabaseClient.auth.updateUser({ password })` (minimum 8 characters + confirmation match).

### 2.13 `admin-teachers.html` — Manage Teachers (`⚙️ Studio → Teachers`, Admin Only)
- **Purpose:** Allows active studio administrators (`is_admin = true` and `is_active = true`) to create and manage teacher accounts.
- **Behaviour:**
  - **Create Teacher:** Invokes `admin-create-teacher` Edge Function and displays any auto-generated temporary password once with a one-click Copy button.
  - **Manage Existing Teachers:** Invokes `admin-manage-teacher` Edge Function to **Deactivate / Reactivate** teachers (updating `teachers.is_active` and Supabase Auth ban status; prevents self-deactivation), **Send Reset Email** (`resetPasswordForEmail`), or **Generate Temporary Password** (`admin.updateUserById`).
