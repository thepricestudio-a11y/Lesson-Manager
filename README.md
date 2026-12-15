# Lesson Manager (Studio Hub)

**Lesson Manager** (*Studio Hub*) is a multi-teacher music studio management web application for logging lessons, tracking annual payment-plan capacity against teaching availability, managing customer accounts and statements, automating GoCardless Direct Debit synchronisation and Pay-As-You-Go (PAYG) billing, and sending AI-assisted lesson recap emails.

- **Live Web App:** https://thepricestudio-a11y.github.io/Lesson-Manager/
- **Repository:** https://github.com/thepricestudio-a11y/Lesson-Manager

---

## Documentation Index

This repository maintains living technical and operational documentation in Markdown format. Keep these documents updated whenever pages, database objects, or background workflows change:

| Document | Contents |
| :--- | :--- |
| **[Architecture Overview](docs/ARCHITECTURE.md)** | System topology, multi-tenant security model, end-to-end data flows, external service inventory, and current architectural constraints. |
| **[Database & Backend Reference](docs/DATABASE.md)** | Entity-Relationship diagram, all 12 `public` tables, SQL view, Postgres functions & triggers, Row-Level Security (RLS) policies, and the `admin-create-teacher` Edge Function. |
| **[Frontend Application Guide](docs/FRONTEND_GUIDE.md)** | Shared JS modules (`supabase-config.js`, `bouncer.js`, `theme.js`), theming & CSS variables, and page-by-page functional specifications across all 11 HTML pages. |
| **[Automations & Operations](docs/AUTOMATIONS_AND_OPERATIONS.md)** | Daily schedules, GoCardless sync & PAYG billing pipeline (`sync_payments.py`), Google Apps Script bridges, backup procedures, secrets inventory, and troubleshooting. |
| **[UI Tidy-Up & Redesign Roadmap](docs/UI_REDESIGN_ROADMAP.md)** | Confirmed tablet/desktop teaching workflows and 5-step plan to modernise navigation, side-by-side Lesson Logger, unified Families & Schedule screens, and shared `css/studio.css`. |
| **[Multi-Teacher Migration Roadmap](docs/MULTI_TEACHER_ROADMAP.md)** | Current status (~55–60% complete) and phased implementation plan (Phases 4–7) for independent teachers, BACS/Cash payments, and per-teacher GoCardless accounts. |

---

## High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser (GitHub Pages Static Web App)"]
        Pages["HTML Pages (index, menu, logger, billing, statement,<br/>onboarding, edit-details, availability, plan-tracker,<br/>customize, admin-teachers)"]
        SharedJS["Shared JS (supabase-config.js, bouncer.js, theme.js)"]
    end

    subgraph Supabase["Supabase Project (Postgres 17 + Auth + Edge Functions)"]
        Auth["Supabase Auth (JWT Sessions)"]
        DB[("Postgres DB (12 public tables + 1 view)<br/>Tenant RLS via current_teacher_id()")]
        Triggers["DB Triggers (Lesson Fee Calc,<br/>Teacher Provisioning & Guardrails)"]
        EdgeFn["Edge Function: admin-create-teacher"]
    end

    subgraph GitHub["GitHub Actions"]
        GHPages["pages-build-deployment<br/>(Deploy on push to main)"]
        GCSync["schedule.yml -> sync_payments.py<br/>(02:00 UTC Daily Sync & PAYG Sweep)"]
    end

    subgraph Google["Google Workspace & Apps Script Bridges"]
        UploadGAS["Lesson File Upload Web App"]
        CalGAS["Calendar Sync Bridge Web App"]
        NightlyBackup["Nightly 00:30 UTC Sheets Backup"]
        GDrive[("Google Drive & Sheets<br/>(Lesson_Uploads, LessonManager Backups)")]
        GCal[("Google Calendar<br/>(Not Teaching Events)")]
    end

    subgraph External["Third-Party APIs"]
        GoCardless["GoCardless Pro API (Live)"]
        EmailJS["EmailJS Browser SDK"]
        Gemini["Google Gemini API"]
    end

    Pages --> SharedJS
    Pages <-->|"HTTPS / PostgREST + Auth"| Auth
    Pages <-->|"RLS-scoped queries"| DB
    Pages -->|"Admin JWT"| EdgeFn
    EdgeFn --> Auth
    Auth --> Triggers
    DB --> Triggers

    Pages -->|"Attachment Base64"| UploadGAS --> GDrive
    Pages -->|"calendar_api_secret"| CalGAS <--> GCal
    CalGAS --> DB

    Pages -->|"gemini_api_key"| Gemini
    Pages -->|"Lesson recaps & PAYG notices"| EmailJS

    GHPages -->|"Publishes main"| Client
    GCSync <-->|"Customers, Mandates, Payments, PAYG Charges"| GoCardless
    GCSync <-->|"Service Role Key"| DB
    NightlyBackup -->|"00:30 UTC snapshot"| GDrive
    DB -.-> NightlyBackup
```

---

## Repository Structure

```text
Lesson-Manager/
├── .github/
│   └── workflows/
│       └── schedule.yml           # Daily 02:00 UTC GoCardless sync & PAYG charge sweep
├── docs/
│   ├── ARCHITECTURE.md            # System architecture, data flows & design notes
│   ├── AUTOMATIONS_AND_OPERATIONS.md # Cron pipelines, Apps Scripts, secrets & operations
│   ├── DATABASE.md                # Full Postgres schema, views, triggers, RLS & Edge Functions
│   ├── FRONTEND_GUIDE.md          # Shared JS modules & page-by-page functional specs
│   ├── MULTI_TEACHER_ROADMAP.md   # Phased plan & checklist for independent multi-teacher rollout
│   └── UI_REDESIGN_ROADMAP.md     # 5-step interface tidy-up & tablet/desktop workflow redesign plan
├── js/
│   ├── supabase-config.js         # Initialises window.supabaseClient with project URL & publishable key
│   ├── bouncer.js                 # Client-side auth guard redirecting unauthenticated users to index.html
│   └── theme.js                   # Per-teacher theme loader, 11 presets, CSS variables, banner emojis & festive FX
├── index.html                     # Login screen (Supabase email/password sign-in)
├── menu.html                      # Main navigation hub (conditionally reveals Admin button)
├── logger.html                    # Lesson logger, quick-pick slot matcher, Drive attachment upload, Gemini note helper & EmailJS sender
├── billing.html                   # Customer balances dashboard & missing-GoCardless alerts
├── statement.html                 # Printable chronological customer statement of account
├── onboarding.html                # New parent/customer & multi-student (sibling) setup form
├── edit-details.html              # Customer & associated pupil record editor (including GoCardless ID override)
├── availability.html              # "Not Teaching" calendar manager bridged to Google Calendar
├── plan-tracker.html              # Academic-year (1 Aug – 1 Aug) payment plan vs. available teaching slot analyser
├── customize.html                 # Per-teacher studio branding, colours, fonts, banner emojis & reply-to email editor
├── admin-teachers.html            # Admin-only teacher account creation & directory (invokes admin-create-teacher)
├── sync_payments.py               # Python script run by schedule.yml for GoCardless sync & nightly PAYG charges
└── README.md                      # Project overview & documentation entry point
```

---

## Core Functional Workflows

1. **Multi-Teacher Isolation & Branding:** Every teacher authenticates via Supabase Auth (`auth.users` → `public.teachers`). Row-Level Security scopes all tenant tables to `current_teacher_id()`, while `js/theme.js` and `customize.html` apply each teacher's custom studio name, colour palette, typography, banner emojis, and `reply_to_email`.
2. **Lesson Logging & Parent Communication (`logger.html`):** Suggests the current or next scheduled pupil based on weekly `(lesson_day, lesson_time)` slots, displays recent history, live account balance, and remaining academic-year slot buffer, uploads attachments to Google Drive, calculates `lesson_fee` server-side via Postgres trigger, drafts a schedule-aware closing note with Gemini (with a deterministic local fallback), and emails feedback/PAYG notices via EmailJS.
3. **Academic-Year Plan Tracking (`plan-tracker.html`):** Evaluates each plan pupil's billable lessons taken since **1 August** against `plan_lessons` and counts remaining non-blocked weekly slots until the next **1 August**, surfacing shortfalls or tight buffers (`0–1` spare slots).
4. **GoCardless Direct Debit & Nightly PAYG Billing (`billing.html`, `statement.html`, `sync_payments.py`):** Matches GoCardless customers, mandates, and payments to Supabase accounts, computes live balances via the `customer_balances` SQL view, and automatically initiates one-off GoCardless Direct Debit charges overnight for lessons flagged `payg = true`.
5. **Calendar Availability (`availability.html`):** Bridges "Not Teaching" periods two-way with Google Calendar via a Google Apps Script web app.

---

## Local Development & Deployment

Because the frontend uses zero-build vanilla HTML/CSS/JavaScript with CDN dependencies (`@supabase/supabase-js@2`, `@emailjs/browser@4`, Google Fonts):

- **Preview locally:** Serve the repository root with any static HTTP server (for example, `python3 -m http.server 8000`).
- **Deploy frontend:** Pushing or merging changes to the `main` branch automatically triggers GitHub Pages deployment (`pages-build-deployment`).
- **Run payment sync locally:** Requires Python 3.10+ with `gocardless_pro` and `supabase` installed, plus `GOCARDLESS_TOKEN`, `SUPABASE_URL`, and `SUPABASE_KEY` (service-role key) set in the environment (and optional `TEACHER_EMAIL`). **Caution:** `sync_payments.py` connects to the `live` GoCardless environment by default and creates real Direct Debit charges for unprocessed PAYG lessons.

---

## Keeping Documentation Up to Date

Whenever modifying this project:
1. Update **[docs/DATABASE.md](docs/DATABASE.md)** for any table, column, view, trigger, RLS policy, or Edge Function change.
2. Update **[docs/FRONTEND_GUIDE.md](docs/FRONTEND_GUIDE.md)** when adding/removing pages, changing navigation, or altering UI/business logic.
3. Update **[docs/AUTOMATIONS_AND_OPERATIONS.md](docs/AUTOMATIONS_AND_OPERATIONS.md)** and **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** when changing GitHub Actions workflows, `sync_payments.py`, Google Apps Script bridges, or required secrets/settings.
