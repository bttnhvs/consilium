# User flows

Five flows cover the MVP. Each lists the steps, what the system does at each step, and the states the UI must handle. Screen names match `05-screens.md`; the clickable versions are in `prototype/index.html`.

All sample data is fictional (demo patient "Szabó Eszter").

---

## Flow 1: First sign-in and health profile

**Goal:** a new user gets from registration to a profile the agents can use, in under three minutes, and can skip anything.

```mermaid
flowchart LR
  A[Register: email + password] --> C[Profile basics: birth date, sex, height]
  C -->|save or skip| E{What first?}
  E -->|Upload a document| B[Consent: what is sent to AI providers]
  B --> F[Documents: upload]
  E -->|Look around| H[Dashboard, empty state]
```

| Step | User sees | System does |
| --- | --- | --- |
| 1 | Register form (email, password, language) | Creates account, sets locale, sends no marketing |
| 2 | Profile basics, three fields, each optional | Saves the `health_profiles` row |
| 3 | Two choices: upload, look around | Routes to the chosen screen |
| At first upload | Consent dialog listing the AI provider in plain words | Stores consent with timestamp and provider, asks again when the provider changes; without it uploads and consult stay disabled |

Conditions and allergies are added on the profile screen, not here (changed in Phase 3: a long list of questions before the first useful action loses people). Connecting the phone joins step 3 in Phase 6.

**States:** validation errors inline under the field; "Skip" on the basics; progress shown as "Step 1 of 2".

**Copy rules:** say what each field is used for ("The agents use your age to read reference ranges correctly"). Never ask for a TAJ number.

---

## Flow 2: Photograph a document on the phone

**Goal:** a paper lab report becomes a searchable, structured document without typing.

```mermaid
flowchart TD
  A[Documents: tap 'Take photo'] --> B[Camera: one or more pages]
  B --> C[Review pages: reorder, retake, delete]
  C --> D[Upload: row appears with progress]
  D --> E[Processing: transcribing page 1 of 2]
  E --> F[Extracting data]
  F --> G{Confidence}
  G -->|all high| H[Ready: summary + extracted fields]
  G -->|some low| I[Ready + 'Check 1 field' tag]
  I --> J[User fixes the field: 'Edited by you']
  E -->|unreadable| K[Failed: reason + 'Retake' / 'Retry']
```

| Step | User sees | System does |
| --- | --- | --- |
| 1 | Drop zone with "Take photo" (mobile) and "Choose file" | Accepts PDF, JPG, PNG, HEIC up to 25 MB |
| 2 | Native camera via `capture="environment"`; multi-page capture in the Android app | Pages kept in order |
| 3 | Page strip to reorder, crop, rotate, zoom or retake | Nothing uploaded yet |
| 4 | New row at the top with a progress bar | `POST /documents`, job queued |
| 5 | Live status: "Transcribing: page 1 of 2", "Extracting data", "Indexing for search" | SSE `document.status` events |
| 6 | Toast "Processing finished. Check the extracted data." | Status `ready` |
| 7 | Yellow row on low-confidence fields, "Fix" button | User edit wins over re-processing |

**States:** queued, processing (with step label), ready, ready-needs-check, failed (with the reason and what to do). The user can leave the screen; processing continues and the dashboard shows the result.

---

## Flow 3: Search and open the result

**Goal:** find a document by an exact term or by meaning, and land on the right page.

```mermaid
flowchart LR
  A[Search field in top bar or Documents] --> B[Type: 'ferritin' or 'when was my thyroid checked']
  B --> C[Results: title, date, highlighted snippet]
  C --> D[Filter: type, specialty, period]
  C --> E[Open result]
  E --> F[Document viewer opens on the matching page, line highlighted]
```

| Step | User sees | System does |
| --- | --- | --- |
| 1 | Search field (desktop top bar; mobile search icon) | Debounced query, 250 ms |
| 2 | Result count and snippets with the matching words highlighted | Hybrid search: full-text + vector, merged with RRF |
| 3 | Filter chips with counts | Filters applied server-side |
| 4 | Viewer opens at the page of the hit (the matched line is highlighted from Phase 4) | `GET /documents/:id` + page |

**States:** no results ("Try a shorter phrase or clear the filters" + button), slow search (skeleton rows after 400 ms), error with retry.

---

## Flow 4: Ask the consilium and open a citation

**Goal:** the user asks a question in plain language and gets an answer whose every claim can be checked against the source page in one tap.

```mermaid
sequenceDiagram
  actor U as User
  participant UI as Consult screen
  participant R as Router
  participant S as Specialists
  participant G as GP (synthesiser)
  participant C as Safety check
  U->>UI: Question
  UI->>R: POST /conversations/:id/messages
  R-->>UI: router_decision (lab analyst, dietitian, GP)
  par in parallel
    S-->>UI: agent_started, tool_called (Lab trend: ferritin)
  end
  S-->>UI: agent_finished
  G-->>UI: agent_started (summary)
  G->>C: draft answer
  C-->>UI: done (the checked answer with its sources)
  U->>UI: Taps a citation tab
  UI-->>U: Drawer with the source page, quote on top
```

| Step | User sees | System does |
| --- | --- | --- |
| 1 | For a new conversation: "Consilium" or "One specialist" (picker with nine tube-cap avatars) | Mode stored with the conversation |
| 2 | Activity panel: router row, one row per specialist with live tool calls, safety row | SSE events from `agent_runs` |
| 3 | The checked answer appears: GP summary on top, findings with citation tabs, collapsible specialist sections, "Questions for your doctor" | `done` event |
| 4 | Tap a citation: drawer (desktop right, mobile bottom sheet) with the quoted text and the page | Quote (checked against the page text) + page image |
| 5 | "Open full document" from the drawer | Navigates to the viewer at that page |

**States:** waiting (activity panel, answer placeholder), partial (specialist failed: answer says which one and why), AI unavailable (error with retry, question kept), urgent notice (red banner above the answer with the 112 instruction).

**Non-negotiable:** the permanent footer "This is not medical advice. Discuss decisions with your doctor." stays visible on this screen at every scroll position.

---

## Flow 5: Sync and view measurements

**Goal:** readings from the Omron monitor and the Xiaomi scale appear without manual work, and the user can add one by hand.

```mermaid
flowchart LR
  A[Omron connect / Zepp Life] -->|write| B[Health Connect on the phone]
  B -->|read on app open or 'Sync now'| C[Consilium Android app]
  C -->|POST /measurements/batch| D[API]
  D --> E[Measurements screen: chart + recent readings]
  E --> F[Add reading by hand]
```

| Step | User sees | System does |
| --- | --- | --- |
| 1 | First run in the Android app: per-type permission request with the reason for each | Health Connect permission flow |
| 2 | "Last sync: today 7:21, Android app" on Measurements and the dashboard | Reads records since the last sync |
| 3 | Chart per metric (weight, body fat, blood pressure, pulse) with 7 / 30 / 90-day ranges; daily points plus a 7-day average for weight | `GET /measurements` with bucket |
| 4 | Recent readings list, each with its source (Omron, Xiaomi, manual) | Dedup on `(user_id, source, external_id)` |
| 5 | "Add reading" sheet for manual entry; a very high blood pressure gets a fixed notice | Source `manual` |
| 6 | "Import": choose a CSV, check what was understood, confirm | Parses without storing, then source `import` |

**States:** never synced (empty state pointing to the Android app and manual entry), permission revoked (banner with "Open settings"), sync running, nothing new ("No new readings"), Xiaomi not writing to Health Connect (device card explains the fallback; see ARCHITECTURE.md).

In the browser there is no "Sync now": the Devices screen says that syncing runs in the Android app.
