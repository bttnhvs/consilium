# Design system

The source of truth is `design-tokens/tokens.css`. `tokens.json` and `tailwind-theme.css` are generated from it. Components never use a raw hex value.

## Direction

Calm and clinical without being sterile. Three decisions carry the identity:

1. **One accent: surgical-scrub green** (`--hh-accent`, #2b6a5c). Theatre green was chosen for surgery because it rests the eye; here it marks actions, selection and the coordinator's voice. Nothing else competes with it.
2. **Specialty colours from blood-collection tube caps.** Lavender for the lab analyst (EDTA tube, haematology), gold for the dietitian (serum, chemistry), light blue for the hand surgeon (citrate, coagulation), red for cardiology, grey for radiology, pink for dermatology, royal blue for the pharmacist, olive for the physiotherapist. The avatar is drawn as a tube cap: a coloured band over the initials.
3. **The reference range is the main visual unit.** Lab values are never shown as a bare number: a range bar or a chart band shows where the value sits against the reference.

Atkinson Hyperlegible Next is the only typeface. It was designed by the Braille Institute for low-vision readers, and it keeps 0/O, 1/l/I and 5/S apart, which matters when the content is numbers on medical documents.

## Colour

All text pairs pass WCAG AA; figures are in `06-accessibility.md`.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `bg` | #f2f5f3 | #0f1412 | Page background |
| `surface` | #ffffff | #161d1a | Panels, bars, inputs |
| `surface-2` | #e9eeeb | #1e2723 | Hover, sunken areas, viewer background |
| `paper` | #fdfdfb | #e9ebe7 | Document page (stays light in dark mode: it is paper) |
| `ink` | #17201c | #e3eae7 | Primary text |
| `ink-2` | #46524d | #b0bcb7 | Secondary text |
| `ink-3` | #5f6b66 | #94a19b | Tertiary text, axis labels, timestamps |
| `line` | #d7dfdb | #2a3430 | Dividers |
| `line-strong` | #b4bfba | #3d4945 | Decorative borders only |
| `line-control` | #7c8883 | #6f7c77 | Input, chip and toggle borders (3:1 for UI components) |
| `accent` | #2b6a5c | #72c2ab | Primary buttons, links, selection, focus ring |
| `accent-strong` | #1f5146 | #93d6c2 | Hover and pressed |
| `accent-soft` | #deede8 | #1b3530 | Selected row, active nav item |
| `range-band` | #d6ebe3 | #1d3a33 | Reference range fill in charts |
| `warn` / `warn-soft` | #8f5300 / #fbeed6 | #e9aa4c / #3a2b12 | Out of reference range, insights |
| `critical` / `critical-soft` | #b3261e / #fbe2df | #f2877c / #3f1c19 | Urgent notice, failed processing |
| `info` / `info-soft` | #2a5ca6 / #e2ebf8 | #8cb6f2 / #1a2a40 | Notes (e.g. lab name normalisation), measurement citations |
| `low-confidence` | #fff3c2 | #3d3510 | Machine-extracted field that needs a check |

**Semantic rules**

- Out of range is amber (`warn`), never red. Red is reserved for urgent notices and failures, so it keeps its meaning.
- In range is neutral, not green. Green is the accent; a green "normal" would compete with actions.
- Colour never carries meaning alone: out-of-range values also get an arrow and the word "Alacsony" / "Magas"; specialties also get initials and names.

### Specialty colours

| Specialty | Token | Light | Dark | Initials |
| --- | --- | --- | --- | --- |
| Háziorvos (coordinator) | `sp-gp` | #2b6a5c | #72c2ab | HO |
| Laborértelmező | `sp-lab` | #6a56a8 | #b0a1e6 | LÉ |
| Dietetikus | `sp-diet` | #8a6210 | #dcb258 | DI |
| Kézsebész | `sp-hand` | #1f6890 | #74bde3 | KS |
| Bőrgyógyász | `sp-derm` | #a3466f | #e397bc | BŐ |
| Radiológus | `sp-radio` | #59646f | #a9b4c0 | RA |
| Kardiológus | `sp-cardio` | #ad3b33 | #f08e84 | KA |
| Gyógyszerész | `sp-pharm` | #3448a0 | #9fb0f3 | GY |
| Gyógytornász | `sp-physio` | #4f6d1c | #aec96f | GT |

Tinted backgrounds use `color-mix(in srgb, var(--hh-sp-x) 14%, var(--hh-surface))`; specialty text on that tint passes 4.5:1 in both themes.

## Typography

| Token | Size | Use |
| --- | --- | --- |
| `text-2xl` | 36 px | Key figure on a detail screen |
| `text-xl` | 28 px | Screen title (h1) |
| `text-lg` | 22 px | Section title (h2) |
| `text-md` | 18 px | Card title, answer lead sentence |
| `text-base` | 16 px | Body; never smaller for running text |
| `text-sm` | 14 px | Secondary text, chips, table cells |
| `text-xs` | 13 px | Captions, timestamps, axis labels |

Weights: 400 body, 600 labels and buttons, 700 headings and values. Line height 1.55 for body, 1.2 for headings. Numbers in tables, tiles and charts use `font-variant-numeric: tabular-nums`. Running text stays under 68 characters per line. Sentence case everywhere; no all-caps labels in the UI (the fictional paper documents are the only exception, because real ones look like that).

Hungarian formatting: decimal comma (63,1 kg), dates as "2026. okt. 14." in compact places and "2026. október 14." in sentences, time as 7:21. Units as Hungarian labs print them: nmol/l, µg/l, g/l, Hgmm, /perc. Use `Intl.NumberFormat('hu-HU')` and a date pipe, never string concatenation.

## Space, radius, elevation

- **Space:** 4 px grid (`space-1` 4 px to `space-12` 48 px). Screen padding 16 px on mobile, 28–32 px on desktop. Gap between sections 24 px; inside panels 12–16 px.
- **Radius by role:** 4 px range bars and tags, 6 px chips and inputs, 10 px buttons, 14 px panels and sheets, pill for filter chips. Not one radius for everything.
- **Elevation:** panels have a 1 px border and no shadow. Only floating layers (drawer, sheet, toast) get `shadow-overlay`.

## Layout

- App shell: sidebar 248 px from 900 px container width; bottom tab bar (64 px) below that.
- Content max width 1180 px, left aligned in the content column.
- Two-column detail layouts from 1000 px: document viewer 1.15 fr + data 1 fr; chat 1 fr + side panel 300 px; analyte list 320 px + chart.
- Touch targets at least 44 × 44 px.

## Motion

- `duration-fast` 120 ms (hover, chevrons), `duration-base` 220 ms (drawer, toast), `duration-slow` 360 ms (progress bar).
- One easing curve: `cubic-bezier(0.2, 0.7, 0.2, 1)`.
- Motion only answers an action or shows progress: the drawer slides, the progress bar fills, the agent spinner turns, answer blocks appear as they stream. No entrance animations on page load.
- `prefers-reduced-motion`: durations drop to 0, spinners stop, skeleton shimmer stops, the consult run shows its final state at once.

## Iconography

24 px grid, 1.8 px stroke, round caps and joins, no fill. The prototype ships a small inline set drawn in this style. For the app, use Lucide (`lucide-angular`) because it matches the style and is tree-shakable; Angular Material's own icon font is not used. Domain icons: test tube for labs, stethoscope for consult, scale and heart for measurements.

## Charts

- Reference range = a filled band with dashed edges and a label inside ("Referencia: 75–250").
- The last value is emphasised (larger dot, bold label); out-of-range points are amber.
- Daily measurements show as faint dots with a 7-day average line, so day-to-day noise does not read as a trend. The weight axis spans at least 3 kg.
- Axis labels in `ink-3`, 12 px; grid lines in `line`.
- Every chart has an `aria-label` summary and a table of the same values nearby.
- ECharts in the app: map the series colours to the tokens at runtime (read the CSS variables), so theme switches recolour the charts.

## Angular Material

Use Material components for behaviour (dialogs, menus, form fields, date picker) and theme them from these tokens through Material's system CSS variables (`--mat-sys-*`). Check the current Angular Material theming API before wiring this up; it changed between major versions. Where Material's look conflicts with this document, this document wins.
