# Consilium

A personal health record with a team of AI specialists. You upload medical documents (PDFs and phone photos), keep readings from smart devices in one place, and ask questions that a coordinator agent routes to specialists (dietitian, lab analyst, cardiologist and others). Every claim in an answer links to the page of your own document it came from.

Consilium informs and organises. It does not diagnose and never tells anyone to start, stop or change a medication.

**[Try the live demo](https://consilium-demo.onrender.com)** (no sign-up; the free server sleeps when idle, so the first visit can take about a minute) · [90-second video](docs/demo.webm)

> **Status: phases 0–8 are done** and the demo is live. The Android app is built and tested against a simulated Health Connect, and has not been tried on a real phone yet. The plan and the roadmap are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## What it does

- **Documents.** Upload a PDF or phone photos and follow the processing live. The app transcribes them, reads the date, institution, diagnoses, medicines and lab values, and shows them next to the original, where you can correct them. Any document can be explained in plain words.
- **Search** by exact words or by describing what you are looking for; the hit opens at its page.
- **Consilium.** A router picks up to three of nine specialists, they read your documents in parallel, one answer sums them up with a source behind every claim, and a safety reviewer reads it before you do. You can also ask one specialist.
- **Lab trends** join values from different laboratories; a timeline and a short health profile hold the rest.
- **Measurements.** Blood pressure, pulse, weight, body fat, sleep and steps, typed in, imported from CSV (the first four) or read from Health Connect by the Android app.
- **Between visits.** Notices of what changed in a new lab report, weekly digests, reminders for recommended follow-ups, a symptom diary, a photo diary and a rehabilitation plan.
- **At the doctor.** A one-page summary and a bilingual emergency card as PDF, and links to chosen documents that expire.
- **Your data is yours.** Everything can be downloaded as a ZIP, and deleting the account deletes every row and file. Hungarian and English, light and dark.

| Desktop                                                       | Mobile, dark theme                                                                   |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| ![Overview on desktop](docs/screenshots/overview-desktop.png) | ![Overview on a 375 px phone, dark theme](docs/screenshots/overview-mobile-dark.png) |

![An answer of the consilium: who worked on it, and findings with links to the pages they come from](docs/screenshots/consult-desktop.png)

![Search results: the matching words are marked, and each hit opens at its page](docs/screenshots/search-desktop.png)

![Sleep over 30 days: a bar for each day and the seven-day average](docs/screenshots/measurements-desktop.png)

![Lab trend: vitamin D from two laboratories on one line, with the reference range](docs/screenshots/labs-desktop.png)

All data shown is fictional. A 90-second walkthrough, captioned and without sound: [docs/demo.webm](docs/demo.webm).

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    W[Angular web app]
    A[Android app<br/>Capacitor + Health Connect]
  end
  subgraph API[NestJS API /api/v1]
    AU[Auth and sessions]
    D[Documents]
    S[Hybrid search]
    O[Agent orchestrator<br/>router → specialists → synthesiser → safety review]
  end
  WK[Worker<br/>pg-boss jobs: transcribe, extract, index]
  PG[(PostgreSQL 18<br/>pgvector + full-text)]
  OS[(S3-compatible storage<br/>encrypted files)]
  LLM["LlmProvider<br/>Gemini, Claude or fake"]
  EMB[Embedding provider]

  W --> API
  A --> API
  API --> PG
  API --> OS
  WK --> PG
  WK --> OS
  WK --> LLM
  WK --> EMB
  O --> LLM
```

Built so far: the web app, the Android app, the API with auth and documents, measurements, hybrid search, lab trends, timeline and profile, nine specialist agents with their tools, router, source check, synthesiser and safety review, the worker's transcription, extraction, lab normalisation and indexing steps, PostgreSQL, encrypted file storage, and the LLM and embedding providers. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) has the data model, API and agent design.

## Stack

| Layer    | Choice                                                                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Monorepo | Nx 24, pnpm                                                                                                                                                         |
| Web      | Angular 22 (standalone, zoneless, signals), NgRx Signal Store, Angular Material themed from design tokens, Tailwind CSS 4, ECharts, Transloco (hu/en), Lucide icons |
| Android  | Capacitor 9 around the web app, Health Connect (read only)                                                                                                          |
| API      | NestJS 12, REST + SSE, Zod validation shared with the web app                                                                                                       |
| Data     | PostgreSQL 18 with pgvector, Drizzle ORM and migrations                                                                                                             |
| Storage  | S3-compatible (RustFS locally; the demo carries its files in the image)                                                                                             |
| AI       | Swappable `LlmProvider`: Gemini API (default), Claude API, or a keyless fake for dev and tests; Gemini embeddings behind an `EmbeddingProvider`                     |
| Tests    | Vitest (unit), Playwright (end to end), GitHub Actions                                                                                                              |

## Run it locally

Requirements: Node 24, pnpm (`corepack enable`), Docker.

```bash
pnpm install
cp .env.example .env
docker compose up -d      # Postgres (localhost:5433) and RustFS
pnpm db:migrate
pnpm nx serve web         # web on http://localhost:4320, API on :3100
```

`.env.example` sets `LLM_PROVIDER=fake`, so document processing works without a key and returns fictional sample data. For real extraction set `LLM_PROVIDER=gemini` and `GEMINI_API_KEY`; search by meaning uses the same key. The free tier limits requests per model, and one question takes several: in December 2026 `gemini-4-hydrogen` allowed 20 a day, `gemini-3.5-flash-lite` 15 a minute, so the latter is the default for the agents. A consilium makes about ten calls; they are paced to `LLM_REQUESTS_PER_MINUTE`, so set that to 0 with a paid key.

Open http://localhost:4320, create an account, and upload a document on the Documents page.

Checks:

```bash
pnpm nx run-many -t lint typecheck test
pnpm eval:search          # search quality on fictional documents and questions
pnpm eval:consult         # answers of the configured model to fictional questions
pnpm e2e                  # Playwright; needs Chromium system libraries
```

If your machine lacks the browser libraries (for example a fresh WSL), start the servers with `AUTH_RATE_LIMIT=1000 LLM_PROVIDER=fake pnpm nx run web:serve:e2e` (production web build) and run `pnpm e2e:docker`, which runs the same tests in the official Playwright image.

## Android app

The app is a native frame around the running web app that adds Health Connect. It needs Android 8 or newer.

Requirements: JDK 21 and the Android SDK (platform 37, build tools 36 and platform-tools). `JAVA_HOME` and `ANDROID_HOME` are used when set, otherwise `~/.jdks/temurin-21` and `~/Android/Sdk`.

```bash
pnpm android build                    # the APK only
```

On the phone turn on developer options and wireless debugging, then with the web app running:

```bash
pnpm android pair <address:port>      # once; asks for the code the phone shows
pnpm android connect <address:port>   # the address on the wireless debugging screen
pnpm android install                  # builds, installs, links the phone to this machine
```

The phone reaches `localhost:4320` through the encrypted adb connection, so the server stays closed to the network. After the connection is lost, `pnpm android connect` restores it. For a deployed server build with `CAPACITOR_SERVER_URL=https://… pnpm android build`.

## The demo

The [public demo](https://consilium-demo.onrender.com) needs no account: one button opens the record of Eszter Szabó, a fictional patient with 19 generated documents and half a year of measurements, in Hungarian and in English. It is read-only, which the server enforces, and it always shows the same day. No model runs in it: the consultations were recorded with a real model from the same data, through the whole pipeline, and are replayed step by step.

```bash
pnpm db:seed:demo         # the patient, in your local database
pnpm demo:record          # records missing answers; needs LLM_PROVIDER=gemini and a key
```

The release is one Docker image with the API and the web app. To try it locally as a demo:

```bash
docker build -t consilium .
```

### Deploy the demo

`render.yaml` describes the service for [Render](https://render.com) (free plan); the database is a free PostgreSQL on [Neon](https://neon.tech). Create the database, create a Blueprint on Render from this repository, and give it `DATABASE_URL`. The encryption keys are generated there. At every start the app applies the migrations and adds the patient if it is missing. The free plan sleeps after 15 idle minutes, so the first visit can take about a minute.

`E2E_DEMO_URL=<address> pnpm exec playwright test demo` in `apps/web-e2e` runs the demo flows against a running instance.

The screenshots and the video above are taken from a running demo by `DEMO_URL=<address> node tools/media/record.mjs`. `node tools/media/icons.mjs` draws the app icons from `docs/ux/app-icon.svg`.

## Key design decisions

- **The demo cannot be written to by mistake.** One global guard refuses everything that is not a read, unless the handler is marked; a new endpoint is safe without anybody thinking of it. Replayed answers are labelled as recorded wherever they appear.

- **Insights are calculated, not generated.** What changed in a lab report, the weekly digest and the summary for the doctor are made by code from stored values, so they cost nothing and cannot invent a number.
- **Photos of the body never reach an AI provider.** They are written anew on upload, which drops the place and the device, stored encrypted and served through signed links that live for five minutes. Agents see only the date, the body area and the user's note.
- **The document is the source of truth.** Every agent claim about the user's data must cite a document page, and code, not a model, checks it: the quote has to be on that page and every measured value in the claim has to be in the quote. What fails goes back to the model once, then it is left out. The answer is shown only after this check, so nothing unverified appears while it is being written. The UI opens the quote next to the page. Uncited statements are marked as general knowledge.
- **Coordinator pattern, not free-talking agents.** A router picks at most three specialists, they work in parallel with read-only tools, a synthesiser writes one answer and a separate safety review checks it. Runs are bounded and every model call is logged with tokens and duration. A specialist is one config file; the UI gets its name and colour from the API. If one of them fails, the answer is given without it and says so.
- **The synthesiser cannot invent.** It sees only findings whose sources were already verified and refers to them by id. Sources, the "general knowledge" mark and the specialists' names are attached by code; a value or claim that rests on nothing goes back once, then it is dropped.
- **The safety review fails closed.** A separate model call reads every sentence the user would see, in the summary and in each specialist's part, and has medication advice or a diagnosis stated as fact reworded or removed. If the review cannot run, there is no answer. `pnpm eval:consult review` checks it with deliberately bad and deliberately fine sentences.
- **Hybrid search.** Full-text (Hungarian stemming) and vector search are merged with Reciprocal Rank Fusion, so exact terms (drug names, ICD codes) and paraphrases both work. Hungarian endings defeat a stemmer alone ("ferritin" and "ferritint" get different stems), so words also match by unaccented prefix. A similarity threshold, measured with `pnpm eval:search`, keeps unrelated questions at zero results. Without consent or quota the search falls back to words and says so. Agents use the same search function as the UI.
- **Lab values are joined by a dictionary, not by a model.** Laboratories print different names and units for the same test ("D3-vitamin (25-OH)" in nmol/l, "25-OH-D-vitamin" in ng/ml). A versioned dictionary in code maps the names and holds the conversions, so the result is free, repeatable and tested. When it is not sure (unknown name, no known conversion, urine instead of blood) it keeps two trends rather than one wrong one. Each value is judged by the range its own laboratory printed. A newer dictionary re-normalises old documents at start, without any model call.
- **Diagnoses and medicines are suggested, never recorded.** One read from a document is offered for the profile with its source; the user decides, and a refused one stays refused.
- **Home measurements are calculated by code.** Averages, extremes and the change over a period are computed on the server and handed to the specialist as finished sentences; an answer cites the period, and the source opens the readings behind it.
- **The phone only reads, and only six things.** The Android app asks for blood pressure, pulse, weight, body fat, sleep and steps. The health plugin declares some fifty permissions; the manifest removes the rest and the build fails if one comes back. Health Connect record ids make the sync repeatable, a deleted reading does not return, and a sync that broke off starts over.
- **Photos are tidied up before they leave the phone.** Pages can be cropped, turned and retaken in the browser; what was cut off, the table or somebody else's letter, is never uploaded. Drawing the picture anew also drops its place and device data.
- **Installable, but never offline with your data.** The web app can be installed on a phone or a computer. Its service worker is some fifty lines without a library: it keeps one page, for when there is no connection, and nothing else. API answers are marked `no-store`, so health data is not written to the disk of the device.
- **One origin for the browser and the app.** The Android app opens the web app from its server instead of carrying a copy, so the session cookie, the CSRF check and streaming work unchanged and no token is stored in JavaScript. The price is that it needs a connection, which reading from the account needs anyway.
- **Server-side sessions.** A 256-bit random token in an httpOnly, SameSite=Lax cookie; the database keeps only its SHA-256 hash, so a leak yields no usable cookies and any session can be revoked at once. CSRF protection checks the browser's `Sec-Fetch-Site` and `Origin` headers. Passwords use argon2id, and unknown emails cost the same time as wrong passwords.
- **One error shape.** Every API error is `{ code, message, details? }`; the web app translates the code, never the message. Framework messages that could echo a URL or query are replaced.
- **Privacy in the logs.** Logs carry request ids, paths without query strings, status and timing. No bodies, headers, document text, prompts or model output.
- **Design first.** The UI was designed and approved before any code ([docs/ux](docs/ux)): design tokens, components, accessibility checks and a clickable prototype. The app imports the tokens file as-is.
- **Small browser bundle.** Shared Zod schemas use `zod/mini`, which cut the initial bundle from 712 kB to 276 kB.

## Repository

```
apps/web        Angular app (core/, shared/ui/, features/), Android project (android/, shell/)
apps/api        NestJS API (modules/, db/, config/, common/)
apps/web-e2e    Playwright flows
libs/shared     Zod schemas and types used by both apps
docs/           Architecture plan and the approved UX design
```
