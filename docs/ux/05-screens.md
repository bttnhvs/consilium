# Key screens

The six screens in the prototype, with their layout on narrow (< 900 px) and wide containers, the content each block holds, and the copy for every state. Open `prototype/index.html` and use the bar at the top to switch view (Mobil / Asztali), theme (Világos / Sötét) and state (Normál / Üres / Betöltés / Hiba).

UI copy is Hungarian here because it is the default locale; it goes into the i18n files, never into templates.

---

## 1. Áttekintés (Overview) `/`

**Job:** in ten seconds, show what changed and what needs attention.

| Block | Content | Narrow | Wide |
| --- | --- | --- | --- |
| Greeting | "Jó estét, Eszter" + date + one line on the latest sync | Full width | Full width |
| Insight | Newest unread insight: finding as the title, numbers + citation, actions "Labortrend megnyitása", "Kérdezd a konzíliumot", "Elrejtés" | Full width | Full width |
| Fresh readings | Four tiles: weight, blood pressure, pulse, latest out-of-range lab value | 2 × 2 grid | 4 in a row |
| Ask | Question field + three suggested questions | Full width | Left column |
| Recent documents | Last four rows, "Összes" link | Full width | Left column |
| Upcoming | Reminders with a date block | Full width | Right column |
| Devices | Each source with its last sync time | Full width | Right column |

**States**
- Empty: "Még nincs adatod. Tölts fel egy leletet vagy kösd össze a telefonodat…" + "Első lelet feltöltése".
- Loading: skeleton of the title, four tiles and four rows.
- Error: "Nem sikerült betölteni az áttekintést. A szerver nem válaszolt. Ellenőrizd az internetkapcsolatot, majd próbáld újra." + "Újrapróbálás".
- No insight: the insight block is simply absent.

---

## 2. Dokumentumok `/documents`

**Job:** add documents fast and find any of them.

| Block | Content |
| --- | --- |
| Header | Title, count and oldest date |
| Drop zone | Mobile: "Fotó készítése" (primary) + "Fájl kiválasztása". Desktop: drag and drop + "Fájl kiválasztása". Accepted formats and limit in one line |
| Search | Full-text and meaning search across documents, including photographed ones |
| Filters | Chips with counts: Mind, Labor, Zárójelentés, Képalkotó, Ambuláns, Egyéb |
| List | Grouped by year, newest first; rows show processing, failed and needs-check states |

**Photographed pages, before the upload.** The chosen photos stand in place of the drop zone in the order they will have in the document; they can be moved, deleted and added to. A page opens in a drawer:

- **Crop:** four corners, by finger, mouse or arrow keys. What falls outside is shaded and is not uploaded, so the table or somebody else's paper stays on the phone. "Mégis a teljes kép kell" takes it back.
- **Forgatás** turns a quarter to the right, and the crop turns along. **Nagyítás** shows the page large and scrollable, to see whether the writing can be read. **Újrafotózás** puts a new photo in the place of this page; on a computer it opens the file chooser.
- "Kész" keeps the changes, "Mégse" drops them. Everything happens in the browser; the original photo is not sent when it was changed.
- A format the browser cannot show (HEIC outside Safari) says so, and can only be taken again, moved or deleted.

**States**
- Processing row: step label ("Átírás: 1/2 oldal", "Adatok kinyerése", "Indexelés a kereséshez") and a progress bar.
- Failed row: "Nem sikerült kiolvasni: a kép elmosódott. Fotózd le újra jó fényben, vagy próbáld újra." + "Újra".
- No search result: "Nincs találat. Próbálj rövidebb kifejezést, vagy kapcsold ki a szűrőt." + "Szűrők törlése".
- Empty: "Még nincs feltöltött dokumentumod…" + "Első lelet feltöltése".
- Error: as on Overview, with "a dokumentumokat".

---

## 3. Dokumentum `/documents/:id`

**Job:** trust the extracted data by seeing it next to the original, and fix what the machine misread.

| Block | Narrow | Wide (≥ 1000 px) |
| --- | --- | --- |
| Back link, title, type + date + institution, actions "Kérdezz erről", "Újrafeldolgozás" | Top | Top |
| Viewer: original page, page navigation, highlight for a cited line or search hit | First | Left column (1.15 fr) |
| Summary (marked as machine-generated) | Below viewer | Right column, sticky |
| Extracted fields with confidence; low confidence highlighted with "Javítás" | Below | Right column |
| Lab values: name (links to the trend), value + flag, range bar | Below | Right column |
| Diagnoses and follow-ups, each with a citation (discharge summaries) | Below | Right column |

**States:** not found ("Ez a dokumentum már nem létezik…" + back), original file unavailable (error with retry; extracted data still shown), still processing (viewer shows the pages done so far; fields appear as they are extracted).

---

### Közérthetően (document page, Phase 4)

A panel under the summary. "Magyarázd el közérthetően" asks for it once; the result is stored: two or three short paragraphs, then the technical terms of the document with their meaning, then "Gépi magyarázat, nem orvosi vélemény." Reprocessing the document removes it. States: not asked yet, being written, ready, failed with retry.

"Kérdezz erről" opens a new conversation with the question filled in but not sent.

---

## 4. Konzultáció `/consult`

**Job:** ask a question, watch the specialists work, and check every claim against its source.

| Block | Content |
| --- | --- |
| Header | Title, "Az AI-szakértők a leleteidből válaszolnak, és minden állítás mellé odateszik a forrást.", "Új beszélgetés" |
| Who answers | Only before the first question: "Konzílium" / "Egy szakértő", and in single mode the picker with nine tube-cap avatars (3 columns on phones, 5 from 600 px). The choice belongs to the conversation; afterwards one line above the thread says it |
| Previous conversations | Side panel from 1000 px; below that "Korábbiak" opens the same list in a bottom sheet. Title (from the first question), who answered, date, delete with confirmation |
| Turn | Question; urgent notice if any; activity line; answer |
| Composer | At the bottom, disabled while a run is going; the placeholder names the specialist ("Kérdezd a dietetikust…") |
| Footer | "Ez nem orvosi tanács. A döntést beszéld meg az orvosoddal." Always visible |

**Texts of the specialists** (name, role, first question, what they cannot see) come from the server, so a new specialist needs no UI change.

**Activity line.** Open while running, collapsed when done ("2 szakértő, 6 ellenőrzött forrás"). Consilium rows: Útválasztó (whom it chose), one row per specialist with their part of the question and the tools used, Háziorvos (summary), Biztonsági ellenőrzés. Single mode: the specialist and the safety check.

**Consilium answer.** Háziorvos as author with the names of the specialists → lead → the most important findings, each with its sources and the name of the specialist who said it → what is missing from the documents → "Amit a szakértők mondtak", one collapsible section each with everything they found → "Kérdések az orvosodhoz". A disagreement between specialists is said in the lead or in its own finding, never smoothed over. The single answer is the same without the names and sections.

- The answer appears only after every quote was found on the cited page and the safety check has passed. A claim whose quote is not there is not shown as the user's data.
- The emergency check runs in code on the question, so its notice shows at once, before the answer.
- **Source panel:** "A leletben ez áll" with the quote, then the page image, then "Teljes dokumentum". The line is not marked on the image, because the transcription has no coordinates.
- "Kérdezz erről" (document), "Kérdezd a laborértelmezőt" (lab trends) and "Kérdezd a gyógyszerészt" (profile) open a new conversation with the mode chosen and the question filled in, but not sent.
- Before the first question the specialist says what they cannot see: pictures, and that the pharmacist has no interaction database.

**States**
- Running: Vár → Dolgozik → Kész; "A válasz akkor jelenik meg, amikor a szakértők végeztek, és ellenőriztük. Ez akár egy-két perc is lehet." (the free tier's calls per minute)
- **One specialist failed:** the answer is shown; the row says "Hiba", and the section of the specialist says "Most nem válaszolt, ezért az ő szempontja hiányzik."
- **The safety check changed something:** its row says what kind of sentence it took out ("1 mondatot kivett, mert gyógyszert javasolt volna").
- **The safety check could not run:** no answer: "A választ nem tudtuk ellenőrizni, ezért nem mutatjuk meg." with retry.
- **Failure:** "Most nem érkezett válasz" in place of the answer, with retry; the question is kept and does not count towards the limit.
- **Urgent:** red banner under the question, "Ha most mellkasi fájdalmat, hirtelen gyengeséget vagy beszédzavart érzel, hívd a 112-t."
- **Deleted document:** its sources read "A forrást törölted" and cannot be opened; the quote is gone, the answer text stays. The delete dialog of the document says so.
- **Daily limit reached:** the composer is replaced by "Elérted a mai 20 kérdést. Holnap újra kérdezhetsz." A consilium counts as one question.
- **Empty:** who will answer and how, and two suggested questions that fit the chosen specialist.

Every state is in the prototype under "Példa".

---

## 5. Mérések `/measurements`

**Job:** see how a measurement moves over time and where each reading came from.

| Block | Content |
| --- | --- |
| Header | Title, one line on the data path (from the phone, or none yet), "Mérés hozzáadása", and next to it "Szinkronizálás" in the Android app or "Importálás" in the browser |
| Sync status | "Utolsó szinkron: ma 7:21, Android app" |
| Controls | Metric chips (Testsúly, Testzsír, Vérnyomás, Pulzus, Alvás, Lépésszám) and period (7 / 30 / 90 nap). On a phone the row scrolls and the chosen chip is in view |
| Chart | Weight and body fat: faint daily dots + 7-day average. Blood pressure: systolic and diastolic lines with dashed 120 and 80 reference lines (ESH 2023 optimal range). Pulse: single line. Sleep and steps: one bar a day, with the 7-day average as a line over 30 and 90 days and the value on the bar over 7 days |
| Stats | Average, lowest, highest (blood pressure: average, number of readings, highest) |
| Recent readings | Last eight with value, source icon and name, time, delete; "Továbbiak" loads more. Readings at or above 130/85 tagged "Magasabb" |

**States:** no readings yet (three cards: from the phone, from a file, by hand), no reading in the chosen period or metric (one sentence in the chart's place, the controls stay), sync running ("Szinkronizálás…"), nothing new ("Nincs új mérés"), permission revoked (banner with "Beállítások megnyitása"), error.

**Sleep and steps.** Both are totals of a day. Sleep counts to the day of waking, without the time awake at night; an afternoon sleep is added to it. A day without data stays empty, it is not a zero. Today's steps are still growing: a dashed bar, "eddig" in the list, and not in the average, the lowest or the highest. On the overview the steps card shows yesterday. The app judges neither: no goal, no good or bad colour. By hand: hours and minutes and the day of waking, or the steps of a day; where the phone sent data for the same day, that one is shown.

**Adding a reading (drawer).** Vérnyomás (systolic, diastolic, pulse optional), Testsúly (body fat optional) or Pulzus, and when it was measured, now by default and never in the future. Values outside what a device can show, or a diastolic at or above the systolic, get an error under the field.

**Very high blood pressure.** At 180/110 or above, after saving, a fixed text asks for a rest and a second measurement, says when to see a doctor the same day and when to call 112. It is code, not a model. The same text stands above the chart while the newest synced reading of today is that high.

Sources, checked on 2 January 2027: [2023 ESH guidelines](https://mdosz.hu/hun/wp-content/uploads/2023/06/2023-esh-hypertension.pdf) (the draft edition), table 1: optimal below 120 and below 80, high-normal from 130 and/or 85, grade 3 from 180 and/or 110. The limit of the notice is lower than the 180 and/or 120 of the [CDC](https://www.cdc.gov/high-blood-pressure/about/index.html), whose list of symptoms it follows. These classes are for readings at a doctor's; at home hypertension starts at an average of 135/85 (table 4), so the tag says only "Magasabb". No doctor has reviewed the wording.

**Deleting.** Any reading can be deleted (someone else stood on the scale). A deleted synced reading does not come back with the next sync.

**Import (drawer).** 1. Choose a CSV file, or download a sample. 2. Check: how many readings are new, already stored or not understood (with line number and reason), what each column holds (recognised from its name, can be changed), the first three readings. An ambiguous date (03/04) asks for the date order. 3. "42 mérés importálása". Nothing is stored before that, and the file itself is never stored. The time may be in a column of its own; a date without a time counts as noon.

Content to confirm before release: the blood-pressure reference lines and their source label.

---

## 6. Labortrendek `/labs`

**Job:** see every lab value over time against its reference range, across different labs.

| Block | Narrow | Wide |
| --- | --- | --- |
| Header: count of analytes, documents and labs; one line on name normalisation | Top | Top |
| Analyte picker | Horizontal chips, out-of-range ones with an arrow | Left list (320 px): name, flag tag, latest value, compact range bar |
| Analyte header: name, latest date, big value, flag | Below picker | Right column |
| Chart: points per test date, labelled values, reference band, out-of-range points amber | | Right column |
| Normalisation note when names differ: „D3-vitamin (25-OH)” és „25-OH-D-vitamin” | | Right column |
| Values and sources table: date, result + flag, reference (hidden below 600 px), citation tab | | Right column |
| "Kérdezd a laborértelmezőt" | | Right column |

- The band in the chart is the range on the latest document; when laboratories print different ranges the legend says so. Every value is judged, and coloured, by its own range.
- A value converted to the unit of the trend also shows what the document says: "A leleten: 15,2 ng/ml". An uncertain reading carries "Bizonytalan kiolvasás".
- A value without a document date is in the table but not on the chart.
- Out-of-range analytes come first in the list. The chosen one is in the URL.

**States:** empty ("Még nincs laboreredményed. Tölts fel egy laborleletet…"), single measurement (chart shows one point with the band; text "Egy mérés: a trendhez legalább kettő kell"), loading, error.

---

## Sign-in: Belépés `/login` and Regisztráció `/register`

Added in Phase 0, built from the component set without a prototype screen (owner decision). Screenshots in the browser match this description.

**Job:** get in, or create an account, with as little as possible between the user and the app.

| Block | Content |
| --- | --- |
| Brand | Tube-cap mark + "Consilium", above the card |
| Card (`.panel`) | h1, one lead sentence, the form |
| Login form | E-mail-cím, Jelszó (show/hide toggle), primary button "Belépés" |
| Register form | E-mail-cím, Jelszó with hint "Legalább 10 karakter…", "A felület nyelve" select (switches the UI at once), primary button "Fiók létrehozása", note "Nem küldünk hírlevelet és reklámot." |
| Footer link | "Még nincs fiókod? Regisztráció" / "Van már fiókod? Belépés" |

**Layout:** one column, max 420 px, centred; 16 px gutter at 375 px, more top space from 480 px. No sidebar or tab bar.

**States**
- Field errors appear under the field after leaving it or on submit: `aria-invalid`, `aria-describedby`, critical colour plus an icon.
- Server errors appear as a `role="alert"` box at the top of the form: "Hibás e-mail-cím vagy jelszó.", "Ezzel az e-mail-címmel már van fiók…", "Túl sok próbálkozás. Várj egy percet…", "Nem értük el a szervert…".
- Pending: the button is disabled, `aria-busy`, label "Belépés…" / "Fiók létrehozása…".
- After login the user returns to the page they asked for (`returnUrl`, same-app paths only); after registration to the first steps (screen 11).

The profile and "add data now?" steps of Flow 1 are screen 11; the consent comes before the first upload (Phase 1).

---

## 8. Keresés `/search`

**Job:** find the right page by an exact word or by describing it.

| Block | Narrow | Wide (≥ 900 px) |
| --- | --- | --- |
| Search field | On the page, under the title | The top bar field; the page does not repeat it |
| Before a query | One line on what can be typed, three example searches as buttons | Same |
| Type filter | Chips with counts, only types that have a hit; scrolls sideways | One row |
| "Szakterület" and "Időszak" | Two labelled selects side by side | Same, max 220 px each |
| Results | One row per document, best passage first | Same |

**Result row** (`hh-search-hit`): type stripe, title, type + date + institution, the passage with the matching words marked, page number, "+2 további találat ebben a dokumentumban". The whole row is one link; it opens the document at that page. A hit found by meaning only has no marked words, so it carries the tag "Jelentés alapján" to explain why it is there.

- Typing searches after a 250 ms pause; Enter searches at once. From another screen the top bar searches on Enter only, so typing never pulls the user away. The query and filters live in the URL, so Back and reload keep them.
- Marked words use `--hh-accent-soft` plus semibold, so colour is not the only cue.
- Marking the line on the original page comes with citations in Phase 4; until then the viewer opens at the right page.

**States**
- Searching: skeleton rows after 400 ms; previous results stay until then.
- No result: "Nincs találat. Próbálj rövidebb kifejezést, vagy írd le másképp." With filters on: "Kapcsold ki a szűrőket, vagy próbálj rövidebb kifejezést." + "Szűrők törlése".
- Words only (no AI consent, or the embedding service is unavailable): a notice above the results, "Most csak szó szerint tudunk keresni, jelentés alapján nem. Próbálj a leletben szereplő szavakat."
- No documents yet: "Még nincs miben keresni" + "Első lelet feltöltése".
- Error: "Nem sikerült a keresés" + "Újrapróbálás".

---

## 9. Idővonal `/timeline`

**Job:** see what happened when, and jump to the document.

| Block | Narrow | Wide (≥ 900 px) |
| --- | --- | --- |
| Specialty filter | Chips with a colour dot and count, scrolls sideways | One row, wraps to scroll |
| Year heading | Year + "6 dokumentum" | Same |
| Entry | Dot and date above the card, line on the left | Date left of the line, card on the right |
| "Dátum nélkül" | Last section; documents without a date, with "Dátum megadása" (opens the date field on the document page) | Same |

**Entry card:** title, specialty (coloured, always with its name), institution, the first two lines of the summary, and "1 érték a tartományon kívül" when a lab value is outside its range. The whole card is one link to the document. Newest first. Measurements and symptoms join in the phases that bring them.

- The filter lives in the URL. An `<ol>` per year, `<time datetime>` for dates.

**States:** empty ("Még üres az idővonalad" + "Első lelet feltöltése"), loading, error. Documents still being processed are not listed.

---

## 10. Profil `/profile`

**Job:** record the few facts that change how results are read; every field is optional.

| Block | Content |
| --- | --- |
| Suggestion | One diagnosis read from a document, with its citation tab; "Felveszem" / "Nem kell". Nothing enters the profile by itself, and a refused one is not offered again |
| Alapadatok | Birth date (with age), biological sex, height, blood type; "Szerkesztés" turns the panel into a form in place |
| Betegségek, állapotok | Name, "Fennáll" / "Rendeződött", since, ICD-10 code if known; add and edit in a drawer (bottom sheet on phones) |
| Allergiák | Substance, reaction, severity; same pattern |
| Gyógyszerek, vitaminok | What the user takes now: name, dose and time as they wrote it, "Gyógyszer" or "Vitamin, étrend-kiegészítő", since when; "Korábban szedett" collapsed below. "Csak feljegyzés arról, amit szedsz. Az adagolásról az orvosod dönt." and "Kérdezd a gyógyszerészt" |
| Privacy line | Who sees it, when it reaches the AI provider, and not to enter a TAJ number |

Two columns from 1000 px: basics and allergies, then conditions and medications. The emergency card comes in Phase 8.

- A medication read from a document is offered as "Szeded ezt?" with its citation tab. "Igen, felveszem" opens the form filled in, so the user checks it before saving; "Nem szedem" never offers it again. Suggestions come one at a time, with the number still waiting.

- Deleting a row asks for confirmation in a dialog, like deleting a document.
- Each field that needs it says why it is asked ("sok referenciaérték korfüggő"). The app never calculates its own reference range from these; it always uses the one printed by the lab.

**States:** empty fields show "Nincs megadva", empty lists one line; loading, error; field errors as on the sign-in form.

---

## 11. Első lépések `/welcome`

**Job:** after registration, offer the basics and the first useful action, in two short steps.

1. "Néhány alapadat rólad": birth date, biological sex, height. "Mentés és tovább" or "Kihagyom".
2. "Mivel kezdjük?": "Feltöltök egy leletet" → `/documents`, "Előbb körülnézek" → `/`.

Same frame as sign-in: no navigation, one card, max 460 px. Shown once, right after registration; reachable later only through the profile. "2. lépés a 2-ből" tells where the user is. The AI consent stays at the first upload, where it is needed.

---

## Not in the prototype yet

Settings and the multi-page camera of the Android app. Their flows are in `01-user-flows.md`; their screens come in a later design round or are built straight from the component set.

---

## AI consent, version 3 (Phase 5)

The sentence about questions names the medication list: "…és amikor kérdezel, az adott beszélgetés, a profilod a gyógyszerlistáddal együtt, és a válaszhoz szükséges leletrészletek." Because more data is sent than before, everyone is asked again before the next question or upload.

---

## Eszközök `/devices` (Phase 6)

**Job:** see where readings come from, and connect or disconnect a source.

| Block | Content |
| --- | --- |
| Android telefon | State ("Összekötve"), one row per type (Vérnyomás, Pulzus, Testsúly, Testzsír) with the device and app it comes from and its newest reading, last sync, "Szinkronizálás" (app only), "Leválasztás" |
| Nem érkezik meg egy mérés? | Three steps: is it in the maker's app, is sharing to Health Connect on, otherwise a file or by hand |
| Fájlból | Earlier imports with the number of readings, each can be deleted as a whole; "Fájl importálása" |
| Kézzel | "Mérés hozzáadása" |

**States**
- **App, first start:** "Kösd össze a telefonoddal": the four types with the reason for each, then "Engedélyek megadása" opens the Android window. A type that is not allowed is left out, the others work. The card names the account the readings go to. The first sync reads the last 30 days. Another account signing in on the same phone sees this card too, also when it is connected from its own phone.
- **App, permission revoked:** the banner of the Measurements screen, and "Nincs engedély" on the types concerned. When only some are missing, such as the ones a newer version asks for, a "Hiányzó engedélyek" button next to the sync asks again, and opens the Health Connect settings when Android no longer asks.
- **App, Health Connect missing or outdated:** the same card with "Health Connect telepítése".
- **Browser, never connected:** the three steps to connect the phone; the browser cannot read Health Connect.
- **App, no permission given in the Android window:** a note in the first-start card says where to give it later, with "Beállítások megnyitása"; Android stops asking after two refusals.
- **Disconnecting** keeps the readings, and stops the phone until the user connects it again.

"Mi történik a méréseimmel?" is also the page Health Connect opens from its permission window: what is read, where it goes, who gets it, how to take it back.

---

## Measurements in answers (Phase 6)

- The GP, dietitian, cardiologist and physiotherapist see measurements; their first-question text says so.
- **Citation:** the tab with the `info` edge and the activity icon, "Vérnyomás, utolsó 30 nap". It opens the source drawer: average, number of readings and highest, then the readings the specialist worked from, and "Grafikon". The numbers are calculated by code, not by the model.
- A deleted reading disappears from the drawer; if none is left, the tab says "A méréseket törölted". Readings added after the answer do not appear in it.

---

## AI consent, version 4 (Phase 6)

The sentence about questions ends "…és a válaszhoz szükséges leletrészletek és mérések." A note at the top says why it is asked again: "A szakértők mostantól a méréseidet is látják." Readings can be stored and viewed without consent; declining only turns off the AI features.

---

## Overview additions (Phase 7)

- The insight block shows the newest unread insight and gains "Összes észrevétel".
- "Hogy vagy ma?" card with "Bejegyzés írása" opens the symptom diary.
- "Közelgő" shows the next three open reminders with how far away they are; overdue ones in the `warn` colour and in words ("7 napja esedékes").

## Észrevételek `/insights` (Phase 7)

**Job:** see what a new document changed, and how last week went.

| Block | Content |
| --- | --- |
| Lab change | Title with the change, document date and laboratory, one row per value (before, now, unit, flag), source tab, "Labortrend megnyitása", "Kérdezd a konzíliumot", "Elrejtés" |
| A múlt heted | Weekly averages next to the week before, outliers, what is due |
| Elrejtve | Hidden ones, can be brought back |

The numbers are compared by code, and the page says so. It states changes, never causes. Empty: "Nincs új észrevétel".

## Emlékeztetők `/reminders` (Phase 7)

**Job:** no check-up is forgotten. Groups: within 30 days (overdue first), later, done (folded). "Megvolt" closes one; a repeating one gets its next date. A check-up found in a document is offered with its source and never added by itself. The note at the bottom says that the phone gives no notification, and that the doctor decides which screening is needed.

## Tünetnapló `/symptoms` (Phase 7)

**Job:** write down a symptom in seconds. Form: text, strength (Enyhe, Közepes, Erős), tags, day. Entries are grouped by day and filtered by tag. Words of an emergency (same list as for questions) show a fixed notice: call 112, and that nobody watches the diary. The entry is saved either way. Entries also join the timeline under their own filter.

## Vizit-felkészítő `/visit` (Phase 7)

**Job:** one page for the doctor. Left: own questions, and what goes on the page; right: a live preview and "PDF letöltése". The page carries only stored data, each lab value with its date and laboratory, and says that it is the patient's own summary. In an answer of the consilium, each question for the doctor can be added with one tap.

## Fotónapló `/photos` and `/photos/:id` (Phase 7)

**Job:** see how one spot changes. Series as cards; a series has a comparison of any two dates with a slider (a native range input, so it works from the keyboard) and the list of photos. Permanent notes: the app does not assess pictures, when to show a spot to a doctor, and that photos never reach an AI provider. Opened from a series, the new photo form does not ask for the series. The prototype uses drawings, no real photos.

## Rehabilitáció `/rehab` (Phase 7)

**Job:** keep up the exercises given by a doctor or physiotherapist. Today's exercises with one round button per occasion, the last seven days as bars with numbers, the source document, and a fixed note to stop and ask if pain, swelling or numbness grows. The app suggests no exercise; the user enters the plan. One plan runs at a time; a closed one stays in a folded list at the bottom. The plan's own block holds its start, source, note, a link to the reminders, and the edit and close buttons.

## AI consent, version 5 (Phase 7)

The sentence about questions ends "…leletrészletek, mérések és naplóbejegyzések. A fotónaplód képei nem kerülnek hozzá." The note at the top names the symptom diary, the rehabilitation plan and the notes of the photo diary. The diaries work without consent.

## Demo (Phase 8)

**Entrance `/start` on the public site:** one button, "Demó megnyitása". No registration and no password form there. The language switch is on this page, because many visitors read English; the link to the source code is next to it.

**Band:** every page carries "Demó. Szabó Eszter kitalált páciens, itt semmi nem menthető." above the top bar.

**Nothing is saved:** forms open and can be filled, but a note stands in place of the save button and of the upload area. Small row actions (tick, delete, hide) answer with a toast. The server refuses every write on its own (403 `demo_read_only`); the client is only the polite half. Language and theme work and stay in the browser.

**Konzultáció:** a list of 8 to 10 recorded questions instead of the composer. The recorded run plays with the same progress steps as a live one. "Felvett válasz" stands above the answer. The list is at `/consult`, a recording at `/consult?q=`. Each question is recorded in Hungarian and in English. Links such as "Kérdezd a konzíliumot" lead to this list. Explanations of documents are shown ready-made.

## Beállítások `/settings` (Phase 8)

**Job:** appearance, privacy and the user's own data. Blocks: language, theme (system, light, dark), installing, AI consent with its date and provider, usage this month by purpose, link to Megosztás, data download, account.

- **Installing, "Consilium a készülékeden":** the app icon, what it brings (an own icon, no browser bar) and one of four: the button, when the browser offers to install; three steps for the Share menu on an iPhone or iPad; a sentence pointing to the icon or the browser's menu, when the browser can install but makes no offer (it is installed already, or the offer was refused); otherwise a sentence naming browsers that can. Hidden once installed and in the Android app. It works in the demo too. A note says that no data is kept on the device, so nothing shows without internet.
- Withdrawing the consent asks for confirmation: uploads and questions stop, what was made so far stays.
- The ZIP holds documents, photos, measurements, diaries and conversations. A note says that the downloaded file is not encrypted.
- Deleting the account asks for the password. It removes every row and file and ends the shared links.

## Megosztás `/shares` (Phase 8)

**Job:** show chosen documents to a doctor for a limited time. The form asks for the documents (none is ticked at first), 1, 7 or 30 days, and an optional name that only the owner sees. The link is shown once, since only its hash is stored. Live links show their expiry and how often they were opened, and can be revoked; old ones stay in a folded list.

**What the recipient sees, `/s/:token`:** the original files with view and download, and the expiry. No extracted data, AI answers, profile or measurements. An expired, revoked or unknown link gives the same page: "Ez a link már nem él". The page is not indexed by search engines.

## Sürgősségi kártya `/emergency-card` (Phase 8)

**Job:** one printable page for the wallet, opened from Profil. Every label is in Hungarian and English. Allergies, medication, conditions and blood type come from the profile; blood type is marked as self-reported. The name and the contact person are typed in only for the page and are not stored; left empty, a line to write on is printed. Missing data reads "Nincs megadva", never "nincs allergia". In the Android app the page can be read but not downloaded as a PDF.

## No connection

**Job:** stand in for the browser's error page when the app is opened without internet. "Nincs kapcsolat", that the data is safe in the account, and "Újra". It is the only page kept on the device; records, measurements and answers are never stored by the browser. In Hungarian or English by the language of the browser, in light and dark. The icon is `app-icon.svg`; its drawing stays in the middle, so that round and square masks both fit.
