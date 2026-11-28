# Accessibility check

Target: WCAG 2.2 level AA, in both themes, at 375 px and desktop widths. This file records what was checked on the prototype and the rules the Angular build must keep.

## Contrast

Computed from `design-tokens/tokens.css` with the WCAG relative-luminance formula. Text needs 4.5:1; borders of controls and the focus ring need 3:1.

| Foreground | Background | Light | Dark | Required |
| --- | --- | --- | --- | --- |
| `ink` | `surface` | 16.67 | 14.03 | 4.5:1 |
| `ink` | `bg` | 15.19 | 15.22 | 4.5:1 |
| `ink-2` | `surface` | 8.16 | 8.76 | 4.5:1 |
| `ink-2` | `bg` | 7.43 | 9.50 | 4.5:1 |
| `ink-3` | `surface` | 5.55 | 6.39 | 4.5:1 |
| `ink-3` | `bg` | 5.06 | 6.94 | 4.5:1 |
| `ink-3` | `surface-2` | 4.73 | 5.72 | 4.5:1 |
| `accent` | `surface` | 6.33 | 8.18 | 4.5:1 |
| `accent` | `bg` | 5.76 | 8.87 | 4.5:1 |
| `accent-ink` | `accent` | 6.33 | 7.64 | 4.5:1 |
| `accent` | `accent-soft` | 5.24 | 6.27 | 4.5:1 |
| `ink` | `accent-soft` | 13.80 | 10.75 | 4.5:1 |
| `warn` | `surface` | 6.17 | 8.43 | 4.5:1 |
| `warn` | `warn-soft` | 5.37 | 6.73 | 4.5:1 |
| `critical` | `surface` | 6.54 | 6.97 | 4.5:1 |
| `critical` | `critical-soft` | 5.31 | 6.13 | 4.5:1 |
| `info` | `info-soft` | 5.49 | 6.96 | 4.5:1 |
| `ink` | `low-confidence` | 14.96 | 10.02 | 4.5:1 |
| `line-strong` | `surface` | 1.89 | 1.83 | none (decorative) |
| `line-control` | `surface` | 3.68 | 3.94 | 3:1 (non-text) |
| `line-control` | `bg` | 3.35 | 4.27 | 3:1 (non-text) |
| `focus` | `surface` | 6.33 | 10.32 | 3:1 (non-text) |
| `accent` | `range-band` | 5.08 | 5.88 | 4.5:1 |

| Specialty colour | on `surface` light / dark | on its 14% tint light / dark |
| --- | --- | --- |
| `sp-gp` | 6.33 / 8.18 | 5.16 / 6.25 |
| `sp-lab` | 5.98 / 7.42 | 4.91 / 5.79 |
| `sp-diet` | 5.48 / 8.62 | 4.53 / 6.53 |
| `sp-hand` | 6.10 / 8.27 | 4.99 / 6.34 |
| `sp-derm` | 5.73 / 7.69 | 4.69 / 5.98 |
| `sp-radio` | 6.04 / 8.15 | 4.97 / 6.22 |
| `sp-cardio` | 6.09 / 7.27 | 4.94 / 5.71 |
| `sp-pharm` | 8.14 / 8.15 | 6.49 / 6.21 |
| `sp-physio` | 5.94 / 9.29 | 4.90 / 6.94 |

`line-strong` is used only for decorative edges (the mobile frame, the document thumbnail). Any border that tells the user "this is a control" uses `line-control`.

The paper document in the viewer keeps its own dark-on-light colours in dark mode, because it represents a scan.

## Touch targets

Measured on all six prototype screens at 390 px width:

- Buttons, icon buttons, chips, segmented controls, suggestion buttons, tab bar items, text links in section headers and table rows: at least 44 px high.
- Citation tabs are 28 px high. They sit inline in sentences, so 44 px would break the reading line; they meet WCAG 2.5.8 (24 × 24 minimum) and have at least 4 px spacing. Keep them at 28 px or more.
- The search input is 42 px inside a 44 px field.

## Keyboard

- Skip link "Ugrás a tartalomra" is the first focusable element.
- Every control is a real `<button>`, `<a>`, `<input>` or `<summary>`; nothing clickable is a `<div>`.
- Visible focus: 3 px outline in `focus`, 2 px offset, on every focusable element.
- On route change, focus moves to the screen's `<h1>` (programmatic focus, no outline).
- Drawer and bottom sheet: focus moves to the close button when opened, returns to the element that opened it when closed; Esc closes. The Angular build must also trap focus inside (Angular CDK `FocusTrap`); the prototype does not.
- Filter chips and toggles expose state with `aria-pressed`; navigation with `aria-current="page"`.

## Screen readers

- Landmarks: `nav` (primary, twice: sidebar and tab bar, with the same label), `header`, `main`, `aside` on consult, `role="search"` on the search form.
- Range bars are `role="img"` with a full sentence: "38 nmol/l, referencia 75–250, alacsony".
- Charts have an `aria-label` summary, and the same values are available as a table on the same screen (Lab trends: "Értékek és források"; Measurements: "Legutóbbi mérések").
- Citation tabs announce "Forrás: {title}, {date}, {page}. oldal. Megnyitás".
- The consult answer is `aria-live="polite"`; the urgent notice is `role="alert"`; toasts are `role="status"`; processing rows announce their step.
- Decorative icons and tube-cap avatars are `aria-hidden`; the specialist name is always text.
- `lang="hu"` on the document; English UI sets `lang="en"`.

## Not relying on colour

- Out-of-range values: amber dot or point + arrow icon + the word "Alacsony" or "Magas".
- Specialties: colour + initials + name.
- Processing states: icon + words ("Dolgozik", "Kész", "Nem sikerült kiolvasni").
- Low-confidence fields: yellow background + "Bizonytalan kiolvasás" + a count in the panel header ("1 mezőt ellenőrizz").

## Motion and zoom

- `prefers-reduced-motion`: all durations become 0, spinners and skeleton shimmer stop, the consult run renders in its final state at once.
- Layout reflows to one column at 320 px CSS width (WCAG 1.4.10); only tables with many columns scroll horizontally inside their own container, and the reference column hides below 600 px.
- Text resizes to 200% without loss: sizes are in rem, no fixed heights on text containers.

## Language

- Plain Hungarian, active voice, sentence case.
- Buttons name the result: "Mérés mentése", "Fotó készítése", "Újrapróbálás".
- Errors say what failed and what to do; they do not apologise.
- Medical wording follows the safety rules: "összefügghet", "érdemes megkérdezni", never "ez a bajod".

## To verify in the Angular build

- [ ] Automated: axe-core in Playwright on the six key screens, both themes.
- [ ] Manual: NVDA + Chrome on Windows and TalkBack on Android for flows 2 and 4.
- [ ] Focus trap in drawers and sheets.
- [ ] ECharts: `aria` option enabled and the companion table present.
- [ ] Health Connect permission screen in the Android app read correctly by TalkBack.
