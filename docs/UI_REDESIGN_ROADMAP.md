# Interface Tidy-Up & Workflow Modernization Roadmap

This roadmap defines the plan to modernise and streamline the **Lesson Manager (Studio Hub)** interface **before** building the remaining Multi-Teacher features (see **[Multi-Teacher Migration Roadmap](MULTI_TEACHER_ROADMAP.md)**).

---

## 1. Design Goals & Confirmed Teacher Workflows

Based on daily studio and school teaching workflows:

1. **Tablet + Desktop First (Responsive Down to Mobile):**
   - Teachers primarily use a **tablet when teaching in schools** and a **desktop in the studio**.
   - Pages should break free of the legacy `550–650px` single-column phone constraint and use wide, touch-friendly (`44px+` controls) responsive 2-column workspaces (`max-width: 1120px`).
2. **"Start-of-Lesson" Pupil Selection:**
   - Teachers select the pupil **at the start of the lesson** so they can reference previous lesson notes while teaching, then complete today's log and send feedback at the end.
   - Previous notes and today's lesson form must sit **side-by-side in view without vertical scrolling** on desktop and landscape tablet.
3. **Eliminate Hub-and-Spoke Navigation:**
   - Replace the standalone 8-button `menu.html` hub with a persistent top navigation bar grouping related workflows into **5 clean areas**.
4. **Keep Personal Studio Identity & Themes:**
   - Retain 100% of `js/theme.js` capabilities—all 11 presets, custom colour pickers, Google Fonts, randomised personal banner emojis, and the interactive festive Christmas mode—wrapped in a cleaner, modern card and typography system.

---

## 2. Consolidated Information Architecture (5 Primary Areas)

```mermaid
flowchart TB
    Login["index.html<br/>(Login)"] --> Nav

    subgraph Nav["Persistent Sticky Top Navigation Bar (js/nav.js + css/studio.css)"]
        direction LR
        T1["📝 Teach<br/>(logger.html)"]
        T2["👨‍👩‍👧 Families<br/>(families.html)"]
        T3["📅 Schedule<br/>(schedule.html)"]
        T4["💰 Billing<br/>(billing.html -> statement.html)"]
        T5["⚙️ Studio<br/>(customize.html + Admin)"]
    end

    OldMenu["menu.html"] -.->|"Auto-redirect"| T1
    OldOnboard["onboarding.html"] -.->|"Auto-redirect"| T2
    OldEdit["edit-details.html"] -.->|"Auto-redirect"| T2
    OldAvail["availability.html"] -.->|"Auto-redirect"| T3
    OldPlan["plan-tracker.html"] -.->|"Auto-redirect"| T3
```

> **Bookmark Safety:** Legacy filenames (`menu.html`, `onboarding.html`, `edit-details.html`, `availability.html`, `plan-tracker.html`) will either serve or smoothly redirect to the consolidated views (preserving query parameters where applicable) so saved iPad/tablet home-screen icons and browser bookmarks never break.

---

## 3. Detailed UI Proposals

### Proposal 1 — Persistent Top Navigation Bar (`js/nav.js`)
- Shared sticky header rendered across every authenticated screen:
  - **Left:** Personal randomised banner emojis (`[data-banner-emojis]`) + custom Studio Name (`[data-studio-name]`).
  - **Centre:** Touch-friendly navigation tabs: **📝 Teach**, **👨‍👩‍👧 Families**, **📅 Schedule**, **💰 Billing**, and **⚙️ Studio** (with active-tab highlighting).
  - **Right:** Compact **Log Out** action.
- Signing in on `index.html` lands directly on **📝 Teach** (`logger.html`).

### Proposal 2 — Side-by-Side "Teach" Workspace (`logger.html`)
- **Slim Top Pupil & Status Bar:**
  - Pupil dropdown and **⚡ Current / Next Slot Quick-Pick** button inline on a single header row.
  - Once a pupil is chosen, replaces the two tall *Associated Account* and *Plan & Availability* cards with two compact, colour-coded status pills:
    - **Account Pill:** e.g. `💰 Settled (£0.00) · Statement ↗` or `💰 Owed: £48.00 · Statement ↗` (opens `statement.html?customerId=...`).
    - **Plan Pill:** e.g. `📊 Plan: 14/30 · +3 Buffer` (red/amber/green).
- **Left Column — Pinned Previous Lessons Reference:**
  - Stays visible beside the form throughout the lesson on desktop and landscape tablet (collapsible drawer on narrow portrait screens).
  - Clear visual distinction between 🔒 *Private Notes*, ✉️ *Sent Feedback*, cancellation notices, and 📎 *Attachments*.
- **Right Column — Today's Lesson Form (Zero Scroll):**
  - Clean segmented mode toggle at the top: **`Present` | `Cancelled / Missed`**.
  - Compact two-column row for `Date & Time`, `Duration`, and `Location`.
  - Inline **✨ Next-Lesson & Unavailability Note** card with 1-tap **`+ Insert into Feedback`**.
  - **Smart PAYG Nudge:** Displays a subtle badge next to the PAYG checkbox when a pupil has no annual plan (`plan_lessons` empty) or has already reached their annual plan limit (`taken >= plan_lessons`).

### Proposal 3 — Unified "Families" Workspace (Merging `onboarding.html` + `edit-details.html`)
- **Two-Pane Master-Detail Layout:**
  - **Left Pane:** Instant search input (`Search parent or pupil...`), **`+ New Family`** button, and a clean list of families showing each student and their weekly lesson slot.
  - **Right Pane:**
    - Selecting an existing family edits parent/biller details (including GoCardless ID) and all associated pupil cards—plus an inline **`+ Add Sibling / Student`** button right inside that family.
    - Clicking **`+ New Family`** opens a clean blank parent + multi-student onboarding form in the same pane.

### Proposal 4 — Unified "Schedule" Workspace (Merging `plan-tracker.html` + `availability.html`)
- Combines **Plan vs. Availability Tracker** (`1 Aug – 1 Aug`) and **"Not Teaching" Periods** onto a single screen (side-by-side or slide-over panel on desktop, segmented sub-tabs on tablet):
  - Adding, editing, or deleting a "Not Teaching" holiday period immediately recalculates every plan pupil's remaining available slots and buffer badges live without leaving the page.
  - Clicking a pupil with `Set Day & Time` deep-links directly to that family/pupil in **Families**.

### Proposal 5 — Shared Modern Design System (`css/studio.css`) & Studio Hub Settings
- **Single Shared Stylesheet (`css/studio.css`):**
  - Replaces 11 separate inline `<style>` blocks with one cohesive token-driven stylesheet wired to `js/theme.js` CSS variables (`--tuxedo-black`, `--nature-green`, `--wood`, `--bg`, `--text`, `--font-heading`, `--font-body`).
  - Modernises cards with subtle borders, refined elevation, consistent form controls (`44px` minimum tap height for tablet use), clean status pills, print-safe rules for `statement.html`, and non-blocking **toast notifications** in place of browser `alert()` dialogs.
  - Preserves festive `body.xmas-mode` candy-cane borders, lights, snowfall, sleighs, and Jingle Bells audio.
- **Unified ⚙️ Studio Area:**
  - Houses **Appearance** (`customize.html`) and **Teachers [Admin]** (`admin-teachers.html` for admins) under clean sub-tabs—providing the exact slot where **Multi-Teacher Phase 4** (*Locations, Hourly Rates, Attendance Rules & Password Change*) will plug in cleanly without adding new top-level tabs.

---

## 4. Implementation Sequence

```mermaid
flowchart LR
    U1["⬜ Step UI-1<br/>Design System & Top Nav<br/>(css/studio.css + js/nav.js)"] --> U2["⬜ Step UI-2<br/>Side-by-Side Teach View<br/>(logger.html)"]
    U2 --> U3["⬜ Step UI-3<br/>Unified Families Page<br/>(Onboarding + Edit Details)"]
    U3 --> U4["⬜ Step UI-4<br/>Unified Schedule Page<br/>(Plan Tracker + Availability)"]
    U4 --> U5["⬜ Step UI-5<br/>Billing, Statements &<br/>Studio Settings Polish"]
```

| Step | Scope | Deliverable |
| :--- | :--- | :--- |
| **Step UI-1: Foundation & Navigation** | Create `css/studio.css` (design tokens, responsive grids, cards, inputs, pills, toast notifications) and `js/nav.js` (sticky 5-tab top bar + emoji/studio-name header). | Shared stylesheet, top nav bar, and toast helper ready across the app; `index.html` login polished and routing to `logger.html`; `menu.html` converted to clean redirect. |
| **Step UI-2: Side-by-Side "Teach" (`logger.html`)** | Refactor `logger.html` into the 2-column tablet/desktop split layout with top status pills, segmented `Present / Cancelled` toggle, smart PAYG hint, and toast feedback. | Zero-scroll lesson logging with pinned previous notes visible from the start of every lesson. |
| **Step UI-3: Unified "Families" Workspace** | Merge `onboarding.html` and `edit-details.html` into a searchable master-detail Families screen supporting new family setup, editing, and inline sibling addition. | Single Families screen + safe redirects from legacy URLs. |
| **Step UI-4: Unified "Schedule" Workspace** | Combine `plan-tracker.html` and `availability.html` so holiday edits update pupil slot buffers live on the same screen, with deep-links to Families for missing slots. | Single Schedule screen + safe redirects from legacy URLs. |
| **Step UI-5: Billing, Statement & Studio Polish** | Apply `css/studio.css` + top nav to `billing.html`, `statement.html` (preserving clean `@media print` output), `customize.html`, and `admin-teachers.html` (as sub-tabs under **⚙️ Studio**), and update `docs/FRONTEND_GUIDE.md`. | Fully unified, modernised 5-tab application ready for Multi-Teacher Phase 4. |
