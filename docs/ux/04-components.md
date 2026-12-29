# Component set

Shared presentational components live in `apps/web/src/app/shared/ui/`. They are standalone, `OnPush`, take signal inputs, emit outputs, and know nothing about the API. The prototype class names are given so the HTML can be lifted directly.

## Domain components (the ones that make this app)

### Citation tab: `hh-citation`
The link from a claim to its source. A tab with a 3 px accent edge on the left, like an index tab on a paper file.

| Input | Type | Notes |
| --- | --- | --- |
| `source` | `{ kind: 'document', documentId, pageNo, quote? } \| { kind: 'measurement', metric, range }` | Matches the `citations` jsonb in `messages` |
| `label` | `string` | "Labor, 2026. okt. 14." |
| `compact` | `boolean` | Shows only the institution and page, for tables |

Output: `open` → the shell opens the citation drawer. Accessible name: "Forrás: {title}, {date}, {page}. oldal. Megnyitás". Measurement citations use the `info` edge colour and an activity icon. Prototype: `.cite`, `.cite.measure`.

### Range bar: `hh-range-bar`
A value against its reference range, in 10 px of height.

| Input | Type | Notes |
| --- | --- | --- |
| `value`, `low`, `high` | `number` | `low = 0` means "below `high`" (e.g. cholesterol) |
| `unit`, `decimals` | `string`, `number` | For the accessible name |
| `compact` | `boolean` | Hides the low/high scale labels |

The domain extends about 35% of the range below and 20% above, and always contains the value. The dot is amber when outside the range. `role="img"`, label: "38 nmol/l, referencia 75–250, alacsony". Prototype: `.range`.

### Tube-cap avatar: `hh-specialist-avatar`
Input `specialist: SpecialistId`, `size: 'md' | 'lg'`. Draws the coloured cap band over the initials. Decorative (`aria-hidden`); the specialist's name is always next to it. Prototype: `.cap`.

### Agent activity panel: `hh-agent-activity`
Input: `run: AgentRunView` built from SSE events. One row for the router, one per specialist (avatar, name, status, tool calls as a list, seconds when done), one for the safety check. Statuses: Vár, Dolgozik (spinner), Kész, Hiba. Collapsible; collapsed once the answer is complete. Prototype: `.activity`, `.act-row`.

### Answer: `hh-consult-answer`
Blocks in this order: author line (GP summary or the single specialist), lead sentence, findings (each with a left bar, amber when out of range, and citation tabs), what is missing, one collapsible section per specialist, "Kérdések az orvosodhoz" list. In a consilium each finding ends with the name of the specialist (`.said`: colour square and name). `aria-live="polite"`. Prototype: `.answer`, `details.spec`, `.doctor-qs`.

### General-knowledge marker: `hh-general-note`
A grey tag "Általános ismeret, nem a saját adataidból" placed before any statement the agent could not cite. Prototype: `.general-note`.

### Urgent notice: `hh-urgent-notice`
Red bordered banner with `role="alert"`, always the first block of an answer when the safety check flags emergency signs. Text names the action first ("hívd a 112-t"). Not dismissible. Prototype: `.urgent`.

### Medical disclaimer footer: `hh-disclaimer`
"Ez nem orvosi tanács. A döntést beszéld meg az orvosoddal." Sticky at the bottom of the consult screen, under the composer. Must not be removable by configuration.

### Document row: `hh-document-row`
Thumbnail with a specialty stripe, title (one line, ellipsis), meta (type, date, institution). States: `ready`, `processing` (step label, progress bar, `aria-live`), `failed` (reason in `critical`, "Újra" button), `needs-check` ("Ellenőrizd az adatokat" tag). Prototype: `.doc-row`.

### Extracted field: `hh-extracted-field`
Label + value + "Javítás" action. `confidence: 'high' | 'medium' | 'low'`; low gets the `low-confidence` background and the note "Bizonytalan kiolvasás". After a user edit it shows "Kézzel javítva" and is never overwritten by re-processing. Prototype: `.extract`.

### Document viewer: `hh-document-viewer`
PDF.js page or image, page navigation, highlight overlay for a cited line or a search hit. Inputs: `documentId`, `page`, `highlight?`. On mobile it sits above the data; on desktop to the left of it. Prototype: `.viewer`, `.paper`.

### Metric tile: `hh-metric-tile`
Label with icon, value with unit, one supporting line (change or average), sparkline, source and time ("Omron vérnyomásmérő, ma 7:23"). Lab tiles swap the sparkline for a range bar and a flag tag. The whole tile is a link. Prototype: `.metric`.

### Insight banner: `hh-insight`
Amber panel: icon, one-sentence title stating the finding, explanation with a citation, actions (open trend, ask the consilium, hide). Prototype: `.insight`.

### Trend chart: `hh-trend-chart`
Wraps ECharts. Inputs: `series`, `referenceRange?`, `referenceLines?`, `mode: 'points' | 'daily'`, `unit`, `ariaSummary`. In `daily` mode draws faint daily dots and a 7-day average line. Prototype: `drawChart()` in `app.js` shows the intended rendering.

### Normalisation note: `hh-normalisation-note`
Info panel shown on a lab trend when one analyte appears under several names: „D3-vitamin (25-OH)” és „25-OH-D-vitamin”. Prototype: `.norm-note`.

## Generic components

| Component | Prototype class | Notes |
| --- | --- | --- |
| Button: primary, secondary, quiet, small | `.btn-*` | Label says what happens: "Mérés mentése", not "OK" |
| Icon button | `.icon-btn` | 44 × 44, always has `aria-label` |
| Filter chip with count | `.chip` | `aria-pressed`; scrolls horizontally on mobile |
| Segmented control | `.seg-ui` | Period (7/30/90 nap), mode (Konzílium / Egy szakértő) |
| Tag | `.tag-warn`, `.tag-ok`, `.tag-info`, `.tag-crit`, `.tag-neutral` | Status words, never colour alone |
| Panel | `.panel` | 1 px border, 14 px radius, no shadow |
| Drawer / bottom sheet | `.drawer` | Right on desktop, bottom on mobile; focus moves in and returns on close |
| Toast | `.toast` | `role="status"`, 3.2 s, says what happened ("Mérés mentve, forrás: kézi bevitel.") |
| Search field | `.search-field` | Visible label for screen readers |
| Date block | `.date-block` | Month and day for reminders |

## State components

Every list and async view uses these three; copy is in `05-screens.md`.

| State | Component | Rule |
| --- | --- | --- |
| Loading | `hh-skeleton` | Shape matches the content; appears after 400 ms; `aria-busy` |
| Empty | `hh-empty-state` | Says what will appear here and offers the one action that fills it |
| Error | `hh-error-state` | Says what failed and what to do; "Újrapróbálás" button; keeps user input |
