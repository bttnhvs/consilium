# Consilium UX design

The UI/UX design step from `docs/ARCHITECTURE.md`. No application code is written until the owner approves this folder; after that, every screen is built from it, and a screen that needs to differ gets its design updated first.

## Contents

| File | What it holds |
| --- | --- |
| `01-user-flows.md` | Five MVP flows step by step: first sign-in, photographing a document, search, asking the consilium, measurement sync |
| `02-navigation.md` | Navigation model, layout by container width, screen map, click depth |
| `03-design-system.md` | Colour, type, space, radius, motion, icons, chart rules, and the reasons behind them |
| `04-components.md` | Domain and generic components with inputs, states and accessible names |
| `05-screens.md` | The six key screens: blocks, narrow and wide layouts, copy for every state |
| `06-accessibility.md` | Contrast figures, touch targets, keyboard, screen reader and motion checks |
| `design-tokens/tokens.css` | Source of truth for all tokens, light and dark |
| `design-tokens/tokens.json` | The same tokens as JSON (generated) |
| `design-tokens/tailwind-theme.css` | Tailwind v4 `@theme inline` mapping to the tokens |
| `prototype/index.html` | Clickable prototype, one self-contained file |
| `prototype/src/` | Prototype sources; `python3 prototype/build.py` rebuilds `index.html` |

## Using the prototype

Open `prototype/index.html` in a browser. The dark bar at the top is not part of the product:

- **Nézet:** Mobil shows a 390 px phone frame, Asztali the full width.
- **Téma:** light or dark.
- **Állapot:** shows each screen's empty, loading or error state.

Things to try:

1. Overview → tap the citation tab in the ferritin insight: the source page opens with the row highlighted.
2. Konzultáció → "Futás újrajátszása": the router, the specialists and the safety check run, then the answer streams in.
3. Konzultáció → "Egy szakértő" → pick the dietitian → send a question.
4. Dokumentumok → choose any file: the processing steps run, then the row asks you to check the data.
5. Dokumentumok → the failed `beutalo_szkennelt.jpg` row → "Újra".
6. Open the October lab document → "Javítás" on the doctor's name → save: the field shows "Kézzel javítva".
7. Search "ferritin", then "zsibbad a kezem": exact words are marked, hits by meaning carry a tag.
8. Mérések → switch metric and period; Labortrendek → pick an analyte.

All data is fictional. The demo patient, institutions, doctors and values are invented.

## Approval checklist

- [ ] The five user flows match how I want to use the app.
- [ ] Navigation: five primary destinations, consult in the middle on mobile.
- [ ] Visual direction: scrub-green accent, tube-cap specialty colours, Atkinson Hyperlegible Next.
- [ ] All six screens clicked through on mobile and desktop.
- [ ] Both themes checked.
- [ ] Empty, loading and error states checked.
- [ ] Consult answer structure: summary first, citations on every claim, specialist sections, questions for the doctor, permanent disclaimer.
- [ ] Copy reads as plain Hungarian.

Approved on: ____________ by: ____________

## Open points

- Blood-pressure reference lines (120/80, ESH 2023): confirm the source and label before release.
- Xiaomi scale via Zepp Life may not reach Health Connect; the Devices screen design depends on that answer (see ARCHITECTURE.md).
- Screens not designed yet: timeline, photo diary, devices, profile, settings, onboarding (consent and profile steps), Android-only capture and permission screens. Sign-in and registration were added in Phase 0 and search results in Phase 2, see `05-screens.md`.
