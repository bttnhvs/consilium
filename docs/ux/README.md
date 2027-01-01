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
2. Konzultáció → "Új beszélgetés" → a suggested question: the router, the specialists and the safety check run, then the answer appears.
3. Konzultáció → "Új beszélgetés" → "Egy szakértő" → pick a specialist → send a question. "Példa" in the top bar shows the special cases.
4. Dokumentumok → choose any file: the processing steps run, then the row asks you to check the data.
5. Dokumentumok → the failed `beutalo_szkennelt.jpg` row → "Újra".
6. Open the October lab document → "Javítás" on the doctor's name → save: the field shows "Kézzel javítva".
7. Search "ferritin", then "zsibbad a kezem": exact words are marked, hits by meaning carry a tag.
8. Profil → "Szeded ezt?" → "Igen, felveszem" → save; then "Kérdezd a gyógyszerészt".
9. Mérések → switch metric and period; Labortrendek → pick an analyte.
10. Mérések → "Mérés hozzáadása" → try 76/118, then 186/112. "Importálás" shows the check before an import.
11. Eszközök, with "Hol nyitod meg" in the top bar: browser, Android app, first start, permission revoked.
12. "Példa" → "Mérésekből": an answer that rests on measurements; tap its source.
13. Tünetnapló → write "mellkasi fájdalom" → save: the fixed emergency notice appears.
14. Fotónapló → "Anyajegy" → drag the slider; Rehabilitáció → tick an occasion; Vizit-felkészítő → untick a part.

15. "Demó belépője" → "Demó megnyitása" → Konzultáció → the first question: a recorded consultation plays. Try to save anything.
16. Beállítások → withdraw the AI consent, download the data, delete the account.
17. Megosztás → "Új link"; then "Amit az orvos lát" in the top bar, with "Megosztott link" set to Lejárt as well.
18. Profil → "Sürgősségi kártya" → type a name.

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
- Very high blood pressure (180/110): confirm the limit and the wording before release.
- Whether OMRON connect and Zepp Life write to Health Connect has to be checked on the phone; the Devices screen offers a file or manual entry if not.
- Screens not designed yet: multi-page capture in the Android app. Sign-in and registration were added in Phase 0 search results in Phase 2, timeline, profile and first steps in Phase 3, medications in Phase 5, devices, import and measurement sources in Phase 6, insights, reminders, symptom diary, visit summary, photo diary and rehabilitation in Phase 7, demo entrance, settings, sharing and the emergency card in Phase 8, see `05-screens.md`.
