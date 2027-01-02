/* Fictional demo patient. Every name, institution and value here is invented. */
const TODAY = new Date('2026-11-17T20:40:00');

const PATIENT = { name: 'Szabó Eszter', first: 'Eszter', initials: 'SE', born: 1992, sex: 'nő' };

const SPECIALISTS = {
  gp:      { id: 'gp',      name: 'Háziorvos',       short: 'HO', cls: 'sp-gp',      role: 'Koordinátor, összegzi a választ', ask: 'Mit kérdezzek a következő viziten?', acc: 'háziorvost', limit: 'A méréseidet és a naplóidat is látja, a fotóidat nem.' },
  lab:     { id: 'lab',     name: 'Laborértelmező',  short: 'LÉ', cls: 'sp-lab',     role: 'Laborértékek, referenciák, trendek', ask: 'Mi változott a legutóbbi laborom óta?', acc: 'laborértelmezőt' },
  diet:    { id: 'diet',    name: 'Dietetikus',      short: 'DI', cls: 'sp-diet',    role: 'Étrend, vitaminok, testsúly', ask: 'Mit jelent az étrendemre nézve a laborom?', acc: 'dietetikust', limit: 'A testsúlyméréseidet is látja.' },
  hand:    { id: 'hand',    name: 'Kézsebész',       short: 'KS', cls: 'sp-hand',    role: 'Kéz és csukló, műtét, rehabilitáció', ask: 'Mikor kell kontrollra mennem a kezemmel?', acc: 'kézsebészt' },
  derm:    { id: 'derm',    name: 'Bőrgyógyász',     short: 'BŐ', cls: 'sp-derm',    role: 'Bőrgyógyászati leletek', ask: 'Mit írtak az anyajegyszűrésen?', acc: 'bőrgyógyászt', limit: 'A fotóidat nem látja, csak a dátumukat és a jegyzeteidet.' },
  radio:   { id: 'radio',   name: 'Radiológus',      short: 'RA', cls: 'sp-radio',   role: 'Képalkotó leletek', ask: 'Mit jelent a csukló MR leletem?', acc: 'radiológust', limit: 'A felvételt nem látja, csak az írott leletet.' },
  cardio:  { id: 'cardio',  name: 'Kardiológus',     short: 'KA', cls: 'sp-cardio',  role: 'Szív- és érrendszeri leletek, vérnyomás', ask: 'Hogyan alakult a vérnyomásom?', acc: 'kardiológust', limit: 'Az otthoni vérnyomás- és pulzusméréseidet is látja.' },
  pharm:   { id: 'pharm',   name: 'Gyógyszerész',    short: 'GY', cls: 'sp-pharm',   role: 'Gyógyszerek, vitaminok', ask: 'Mire figyeljek a gyógyszereimnél?', acc: 'gyógyszerészt', limit: 'A gyógyszerlistádat is látja. Kölcsönhatásról csak általános ismeret alapján beszél, gyógyszer-adatbázisa nincs.' },
  physio:  { id: 'physio',  name: 'Gyógytornász',    short: 'GT', cls: 'sp-physio',  role: 'Mozgás, terhelhetőség', ask: 'Mit javasol a gyógytorna tervem?', acc: 'gyógytornászt', limit: 'A méréseidet és a rehabilitációs tervedet is látja.' }
};

const DOC_TYPES = {
  lab: 'Laborlelet', discharge: 'Zárójelentés', imaging: 'Képalkotó lelet', outpatient: 'Ambuláns lap',
  prescription: 'Recept', referral: 'Beutaló', rehab: 'Gyógytorna terv'
};

const DOCUMENTS = [
  { id: 'lab-2026-10', type: 'lab', sp: 'lab', title: 'Laborvizsgálat: vérkép, vas, D-vitamin', date: '2026-10-14', inst: 'Belvárosi Labor Kft.', doctor: 'dr. Halász Judit', pages: 2, status: 'ready',
    summary: 'Rutin laborvizsgálat. A D-vitamin (25-OH) 38 nmol/l, a referenciatartomány alatt. A ferritin 15 µg/l, a tartomány alsó határán. A vérkép többi eleme és a TSH a tartományon belül van.' },
  { id: 'derm-2026-08', type: 'outpatient', sp: 'derm', title: 'Bőrgyógyászati anyajegyszűrés', date: '2026-08-30', inst: 'Dermacentrum Rendelő', doctor: 'dr. Fekete Ágnes', pages: 1, status: 'ready',
    summary: 'Dermatoszkópos anyajegyszűrés. Kontroll 12 hónap múlva javasolt.' },
  { id: 'rehab-2026-06', type: 'rehab', sp: 'physio', title: 'Gyógytorna terv: jobb csukló', date: '2026-06-20', inst: 'Fővárosi Kézsebészeti Centrum', doctor: 'Molnár Réka gyógytornász', pages: 1, status: 'ready',
    summary: 'Hathetes gyakorlatsor műtét után: ín- és idegcsúsztató gyakorlatok, fokozatos szorítóerő-fejlesztés.' },
  { id: 'hand-2026-06', type: 'discharge', sp: 'hand', title: 'Zárójelentés: kéztőalagút-műtét, jobb kéz', date: '2026-06-03', inst: 'Fővárosi Kézsebészeti Centrum', doctor: 'dr. Kertész Gábor', pages: 2, status: 'ready',
    summary: 'Jobb oldali kéztőalagút-felszabadítás, szövődmény nélkül. Varratszedés 12–14 nap múlva, kontroll 6 hónap múlva.' },
  { id: 'mri-2026-04', type: 'imaging', sp: 'radio', title: 'Csukló MR, jobb oldal', date: '2026-04-22', inst: 'Újbudai Diagnosztikai Központ', doctor: 'dr. Varga Tamás', pages: 1, status: 'ready',
    summary: 'A nervus medianus a kéztőalagútban megvastagodott. Csonteltérés nem látható.' },
  { id: 'lab-2026-03', type: 'lab', sp: 'lab', title: 'Laborvizsgálat: vérkép, vas, D-vitamin', date: '2026-03-10', inst: 'Belvárosi Labor Kft.', doctor: 'dr. Halász Judit', pages: 2, status: 'ready',
    summary: 'A D-vitamin 41 nmol/l, a referenciatartomány alatt. A ferritin 22 µg/l.' },
  { id: 'lab-2025-09', type: 'lab', sp: 'lab', title: 'Laborvizsgálat: kontroll', date: '2025-09-05', inst: 'Kelenföldi Rendelőintézet', doctor: 'dr. Pap Zoltán', pages: 1, status: 'ready',
    summary: 'A D3-vitamin (25-OH) 58 nmol/l. A ferritin 34 µg/l. A vérkép a tartományon belül.' },
  { id: 'ref-2025-08', type: 'referral', sp: 'gp', title: 'Beutaló: kézsebészet', date: '2025-08-28', inst: 'Háziorvosi rendelő, VIII. ker.', doctor: 'dr. Lengyel Anna', pages: 1, status: 'ready',
    summary: 'Beutaló kézsebészeti vizsgálatra jobb kéz zsibbadása miatt.' }
];

/* Search passages: one text chunk each. `means` simulates the meaning-based (vector) half of the search. */
const PASSAGES = [
  { doc: 'lab-2026-10', page: 1, text: 'Ferritin 15 µg/l, referencia 15–150. Vas (szérum) 9,8 µmol/l, referencia 9–30. Hemoglobin 121 g/l.', means: ['vashiány', 'fáradt', 'vérszegény'] },
  { doc: 'lab-2026-10', page: 2, text: 'TSH 2,4 mIU/l, referencia 0,4–4,0. B12-vitamin 318 pmol/l. Koleszterin (összes) 4,6 mmol/l.', means: ['pajzsmirigy', 'vérzsír'] },
  { doc: 'lab-2026-03', page: 1, text: 'Ferritin 22 µg/l, referencia 15–150. 25-OH-D-vitamin 41 nmol/l, referencia 75–250.', means: ['vashiány', 'vérszegény'] },
  { doc: 'lab-2026-03', page: 2, text: 'TSH 2,2 mIU/l, referencia 0,4–4,0. B12-vitamin 342 pmol/l.', means: ['pajzsmirigy'] },
  { doc: 'lab-2025-09', page: 1, text: 'Ferritin 34 µg/l. D3-vitamin (25-OH) 58 nmol/l. TSH 1,9 mIU/l. Koleszterin (összes) 4,4 mmol/l.', means: ['pajzsmirigy', 'vérzsír'] },
  { doc: 'hand-2026-06', page: 1, text: 'Jobb oldali kéztőalagút-felszabadítás helyi érzéstelenítésben. Kézsebészeti kontroll 6 hónap múlva.', means: ['zsibbad', 'csukló', 'műtöttek'] },
  { doc: 'mri-2026-04', page: 1, text: 'Csukló MR, jobb oldal. A nervus medianus a kéztőalagútban megvastagodott. Csonteltérés nem látható.', means: ['zsibbad'] },
  { doc: 'rehab-2026-06', page: 1, text: 'Gyógytorna a jobb csukló műtétje után: ín- és idegcsúsztató gyakorlatok hat héten át.', means: ['zsibbad', 'műtöttek'] },
  { doc: 'derm-2026-08', page: 1, text: 'Dermatoszkópos anyajegyszűrés. Kontroll 12 hónap múlva javasolt.', means: ['bőr'] },
  { doc: 'ref-2025-08', page: 1, text: 'Beutaló kézsebészeti vizsgálatra a jobb kéz zsibbadása miatt.', means: ['csukló'] }
];

/* Lab history. Two institutions name the same analyte differently: normalisation joins them. */
const LAB_SERIES = {
  vitd: { name: 'D-vitamin (25-OH)', unit: 'nmol/l', lo: 75, hi: 250, decimals: 0, points: [
    { date: '2025-09-05', v: 58, doc: 'lab-2025-09', page: 1, raw: 'D3-vitamin (25-OH)' },
    { date: '2026-03-10', v: 41, doc: 'lab-2026-03', page: 1, raw: '25-OH-D-vitamin' },
    { date: '2026-10-14', v: 38, doc: 'lab-2026-10', page: 1, raw: '25-OH-D-vitamin' } ] },
  ferritin: { name: 'Ferritin', unit: 'µg/l', lo: 15, hi: 150, decimals: 0, points: [
    { date: '2025-09-05', v: 34, doc: 'lab-2025-09', page: 1 },
    { date: '2026-03-10', v: 22, doc: 'lab-2026-03', page: 1 },
    { date: '2026-10-14', v: 15, doc: 'lab-2026-10', page: 1 } ] },
  hgb: { name: 'Hemoglobin', unit: 'g/l', lo: 120, hi: 160, decimals: 0, points: [
    { date: '2025-09-05', v: 131, doc: 'lab-2025-09', page: 1 },
    { date: '2026-03-10', v: 126, doc: 'lab-2026-03', page: 1 },
    { date: '2026-10-14', v: 121, doc: 'lab-2026-10', page: 1 } ] },
  iron: { name: 'Vas (szérum)', unit: 'µmol/l', lo: 9, hi: 30, decimals: 1, points: [
    { date: '2026-03-10', v: 12.4, doc: 'lab-2026-03', page: 1 },
    { date: '2026-10-14', v: 9.8, doc: 'lab-2026-10', page: 1 } ] },
  tsh: { name: 'TSH', unit: 'mIU/l', lo: 0.4, hi: 4.0, decimals: 1, points: [
    { date: '2025-09-05', v: 1.9, doc: 'lab-2025-09', page: 1 },
    { date: '2026-03-10', v: 2.2, doc: 'lab-2026-03', page: 2 },
    { date: '2026-10-14', v: 2.4, doc: 'lab-2026-10', page: 2 } ] },
  b12: { name: 'B12-vitamin', unit: 'pmol/l', lo: 145, hi: 569, decimals: 0, points: [
    { date: '2026-03-10', v: 342, doc: 'lab-2026-03', page: 2 },
    { date: '2026-10-14', v: 318, doc: 'lab-2026-10', page: 2 } ] },
  chol: { name: 'Koleszterin (összes)', unit: 'mmol/l', lo: 0, hi: 5.2, decimals: 1, points: [
    { date: '2025-09-05', v: 4.4, doc: 'lab-2025-09', page: 1 },
    { date: '2026-10-14', v: 4.6, doc: 'lab-2026-10', page: 2 } ] }
};

/* Deterministic simulated measurements for the last 90 days */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const MEASUREMENTS = (() => {
  const rnd = mulberry32(17);
  const weight = [], fat = [], bp = [];
  for (let d = 89; d >= 0; d--) {
    const day = new Date(TODAY); day.setDate(day.getDate() - d);
    const t = (89 - d) / 89;
    if (rnd() > 0.18 || d === 0) {
      const at = new Date(day); at.setHours(7, 8 + Math.floor(rnd() * 10), 0, 0);
      const w = 64.5 - 1.4 * t + (rnd() - 0.5) * 0.6;
      weight.push({ at, v: Math.round(w * 10) / 10, src: 'xiaomi' });
      fat.push({ at, v: Math.round((27.9 - 0.7 * t + (rnd() - 0.5) * 0.5) * 10) / 10, src: 'xiaomi' });
    }
    if (rnd() > 0.35 || d < 2) {
      const at = new Date(day); at.setHours(7, 15 + Math.floor(rnd() * 10), 0, 0);
      let s = Math.round(116 + (rnd() - 0.5) * 10), di = Math.round(75 + (rnd() - 0.5) * 8), p = Math.round(65 + (rnd() - 0.5) * 10);
      if (d === 23) { s = 134; di = 86; p = 78; }
      bp.push({ at, sys: s, dia: di, pulse: p, src: d === 41 ? 'manual' : 'omron' });
    }
  }
  const last = bp[bp.length - 1]; last.sys = 117; last.dia = 75; last.pulse = 64;
  weight[weight.length - 1].v = 63.1; fat[fat.length - 1].v = 27.2;
  /* Of its own seed, so the readings above stay as they were. */
  const rnd2 = mulberry32(41), sleep = [], steps = [];
  for (let d = 89; d >= 0; d--) {
    const day = new Date(TODAY); day.setDate(day.getDate() - d);
    const weekend = day.getDay() % 6 === 0;
    if (rnd2() > 0.03 || d < 7) { /* the night the watch was charging is a gap, not a zero */
      const at = new Date(day); at.setHours(weekend ? 7 : 6, 20 + Math.floor(rnd2() * 35), 0, 0);
      sleep.push({ at, v: Math.round((weekend ? 480 : 428) + (rnd2() - 0.5) * 110), src: 'watch' });
      if (d === 2) { const nap = new Date(day); nap.setHours(15, 5, 0, 0); sleep.push({ at: nap, v: 40, src: 'watch' }); }
    }
    if (d !== 33 && d !== 34) {
      const at = new Date(day); at.setHours(12, 0, 0, 0);
      steps.push({ at, v: d === 0 ? 5240 : Math.round((weekend ? 5600 : 7400) + (rnd2() - 0.5) * 5200), src: d === 20 ? 'manual' : 'phone' });
    }
  }
  return { weight, fat, bp, sleep, steps };
})();

const SOURCES = {
  xiaomi: 'Xiaomi mérleg',
  omron: 'Omron vérnyomásmérő',
  watch: 'Okosóra',
  phone: 'Android telefon',
  manual: 'Kézi bevitel',
  import: 'Importált fájl'
};

const REMINDERS = [
  { id: 'r1', kind: 'checkup', date: '2026-12-03', title: 'Kézsebészeti kontroll', sub: 'Fővárosi Kézsebészeti Centrum', repeat: 0 },
  { id: 'r2', kind: 'screening', date: '2026-11-10', title: 'Fogászati szűrés', sub: '', repeat: 6 },
  { id: 'r3', kind: 'screening', date: '2027-08-30', title: 'Anyajegyszűrés', sub: 'Dermacentrum Rendelő', repeat: 12 },
  { id: 'r4', kind: 'checkup', date: '2026-10-14', title: 'Kontroll labor', sub: 'Belvárosi Labor Kft.', repeat: 0, done: true }
];
/* Check-ups read from documents; nothing becomes a reminder without a tap. */
const REMINDER_TIPS = [{ title: 'Kontroll labor', sub: 'Belvárosi Labor Kft.', date: '2027-01-14', doc: 'lab-2026-10' }];

/* Phase 7. Calculated by code from stored values, no model involved. */
const INSIGHTS = [
  { id: 'i1', kind: 'lab', fresh: true, title: 'Két érték csökkent az előző laborod óta', when: '2026. okt. 14., Belvárosi Labor Kft.', doc: 'lab-2026-10', hl: 'ferritin',
    rows: [{ name: 'Ferritin', from: 22, to: 15, unit: 'µg/l', flag: 'in', note: 'harmadszor alacsonyabb, a tartomány alján' }, { name: 'D-vitamin (25-OH)', from: 41, to: 38, unit: 'nmol/l', flag: 'low', note: 'továbbra is a tartomány alatt' }],
    text: 'Érdemes megmutatni a háziorvosodnak.' },
  { id: 'i2', kind: 'digest', title: 'A múlt heted', when: '2026. nov. 9–15.', rows: [['Vérnyomás átlaga', '121/78 Hgmm', 'az előző héten 123/79'], ['Testsúly átlaga', '64,2 kg', 'az előző héten 64,5 kg'], ['Kiugró érték', 'nem volt', '7 vérnyomásmérésből'], ['Esedékes', 'Kézsebészeti kontroll', 'dec. 3.']] }
];
const SYMPTOMS = [
  { id: 's1', date: '2026-11-17', text: 'Délután nagyon fáradt voltam, kávé után sem múlt el.', sev: 'moderate', tags: ['fáradtság'] },
  { id: 's2', date: '2026-11-15', text: 'Hosszabb gépelés után zsibbadt a jobb mutatóujjam.', sev: 'mild', tags: ['csukló', 'zsibbadás'] },
  { id: 's3', date: '2026-11-15', text: 'Este fejfájás, lefekvésre elmúlt.', sev: 'mild', tags: ['fejfájás'] },
  { id: 's4', date: '2026-11-11', text: 'Lépcsőzésnél hamar elfáradtam.', sev: 'moderate', tags: ['fáradtság'] }
];
const VISIT_QS = [{ text: 'Miért csökken a ferritinem, és kell-e vizsgálat?', from: 'consult' }, { text: 'Mikor ismételjük meg a D-vitamin-mérést?' }];
const PHOTO_SERIES = [
  { id: 's1', title: 'Anyajegy', area: 'Bal váll, hátul', photos: [{ date: '2026-02-12', size: 34, note: 'Kiindulás.' }, { date: '2026-06-15', size: 35, note: '' }, { date: '2026-11-08', size: 39, note: 'Nem viszket, nem fáj.' }] },
  { id: 's2', title: 'Műtéti heg', area: 'Jobb tenyér', photos: [{ date: '2026-06-18', size: 26, note: 'Varratszedés után.' }] }
];
let REHAB = {
  title: 'Jobb csukló', start: '2026-10-26', doc: 'rehab-2026-06',
  exercises: [
    { name: 'Íncsúsztatás', amount: '10 ismétlés', per: 3, done: 2, how: 'Nyújtott ujjakból lassan ökölbe, majd vissza.' },
    { name: 'Idegcsúsztatás', amount: '5 ismétlés', per: 2, done: 1, how: '' },
    { name: 'Puha labda szorítása', amount: '3 × 10', per: 1, done: 0, how: 'Csak fájdalommentesen.' }],
  week: [['Sze', 6], ['Cs', 4], ['P', 6], ['Szo', 2], ['V', 5], ['H', 6], ['Ma', 0]]
};

/* The recorded consilium run shown on the consult screen */
const CONSULT_RUN = {
  question: 'Mostanában sokat fáradok. Mit mutatnak a legutóbbi leleteim?',
  agents: [
    { sp: 'lab', task: 'Mely laborértékek térnek el, és hogyan változtak?', tools: ['Labortrend: D-vitamin (25-OH)', 'Labortrend: Ferritin', 'Labortrend: Hemoglobin', 'Labortrend: TSH'] },
    { sp: 'diet', task: 'Van-e étrendi vonatkozása az eltéréseknek?', tools: ['Labortrend: Ferritin', 'Keresés a leletekben: étrend, vitamin'] }
  ]
};

/* Health profile. `suggestions` are diagnoses read from documents; nothing enters the profile without a tap. */
const PROFILE = {
  birth: '1992-04-18', sex: 'nő', height: 168, blood: 'A+',
  conditions: [{ name: 'Vashiány', status: 'active', since: '2026', doc: null }],
  allergies: [{ name: 'Penicillin', reaction: 'kiütés', severity: 'közepes' }],
  meds: [
    { name: 'Vaspótló kapszula', kind: 'supplement', substance: 'vas(II)-szulfát', dose: '1 kapszula', schedule: 'reggel, étkezés előtt', start: '2026-10-20', end: '' },
    { name: 'Fájdalomcsillapító tabletta', kind: 'drug', substance: 'ibuprofén', dose: '400 mg', schedule: 'szükség szerint', start: '2026-06-03', end: '2026-06-17' }],
  suggestions: [{ kind: 'med', name: 'D3-vitamin csepp', dose: 'naponta egyszer', doc: 'lab-2026-10', page: 2 }, { name: 'Kéztőalagút-szindróma, jobb oldal', code: 'G56.0', doc: 'hand-2026-06', page: 1 }]
};

/* Phase 4: conversations with the GP agent only. `seen` marks turns that are already finished. */
const GP_TURNS = [
  { q: 'Mostanában sokat fáradok. Mit mutatnak a legutóbbi leleteim?', tools: ['Profil', 'Labortrend: D-vitamin (25-OH)', 'Labortrend: Ferritin', 'Labortrend: Hemoglobin', 'Keresés a leletekben: fáradtság'], seconds: 14.2, quotes: 4 },
  { q: 'És mit egyek, ha alacsony a ferritin?', tools: ['Profil', 'Keresés a leletekben: étrend, vas'], seconds: 7.8, quotes: 1 }
];
const CONVERSATIONS = [
  { id: 'c1', title: 'Mostanában sokat fáradok', date: '2026-11-17' },
  { id: 'c2', expert: 'gp', title: 'Mit jelent a zárójelentésem?', date: '2026-07-15' },
  { id: 'c4', expert: 'cardio', title: 'Hogyan alakult a vérnyomásom?', date: '2026-11-16' },
  { id: 'c3', expert: 'derm', title: 'Anyajegyszűrés eredménye', date: '2026-08-31' }
].sort((a, b) => b.date.localeCompare(a.date));

/* Plain-language explanations, one per document, made on request and then stored. */
const EXPLANATIONS = {
  'hand-2026-06': {
    text: ['A jobb csuklódban egy szűk csatornán fut át egy ideg, amely a hüvelyk-, a mutató- és a középső ujjad érzéséért felel. A lelet szerint ez az ideg nyomás alatt volt, ezért műtéttel több helyet adtak neki.', 'A műtét helyi érzéstelenítésben, szövődmény nélkül zajlott, és még aznap hazamehettél.'],
    terms: [['carpalis alagút szindróma', 'Kéztőalagút-szindróma: a csukló középső idege nyomás alá kerül, ami zsibbadást okozhat.'], ['decompressio', 'Tehermentesítés: a nyomás megszüntetése műtéttel.'], ['nervus medianus', 'A kar egyik fő idege, a tenyér és az első ujjak érzését adja.']]
  },
  default: {
    text: ['Ez egy rutin laborvizsgálat eredménye. A vérkép a vérsejtjeidet számolja meg, a ferritin a vasraktárat, a TSH a pajzsmirigy működését jelzi.', 'A leleten két érték tér el a megadott tartománytól vagy van annak a szélén. Hogy ez nálad mit jelent, azt az orvosod tudja megítélni.'],
    terms: [['25-OH-D-vitamin', 'A D-vitamin raktározott formája; ebből látszik, mennyi van belőle a szervezetben.'], ['ferritin', 'A vasat raktározó fehérje.'], ['TSH', 'Az agyalapi mirigy hormonja, a pajzsmirigyet szabályozza.']]
  }
};
/* What the document says, word for word, for the source panel. */
const QUOTES = {
  vitd: '25-OH-D-vitamin 38 nmol/l 75–250 L', ferritin: 'Ferritin 15 µg/l 15–150', hgb: 'Hemoglobin 121 g/l 120–160', tsh: 'TSH 2,4 mIU/l'
};

/* What the phone may read, and why; one line per permission of Health Connect. */
const HEALTH_TYPES = [
  { id: 'bp', icon: 'heart', name: 'Vérnyomás', why: 'A vérnyomásgrafikonhoz és a kardiológus válaszaihoz.', from: 'omron', app: 'OMRON connect' },
  { id: 'pulse', icon: 'activity', name: 'Pulzus', why: 'A vérnyomással együtt mért pulzusodhoz.', from: 'omron', app: 'OMRON connect' },
  { id: 'weight', icon: 'scale', name: 'Testsúly', why: 'A testsúlygrafikonhoz és a dietetikus válaszaihoz.', from: 'xiaomi', app: 'Zepp Life' },
  { id: 'fat', icon: 'scale', name: 'Testzsír', why: 'Ha a mérleged ezt is méri.', from: 'xiaomi', app: 'Zepp Life' },
  { id: 'sleep', icon: 'moon', name: 'Alvás', why: 'Ahhoz, hogy lásd, mennyit alszol. Csak az időtartamát olvassuk.', from: 'watch', app: 'az órád appja' },
  { id: 'steps', icon: 'steps', name: 'Lépésszám', why: 'A napi összes lépésedhez. Útvonalat és helyadatot nem olvasunk.', from: 'phone', app: 'Health Connect' }
];
/* A made-up export, as the import step sees it. */
const IMPORT_FILE = {
  name: 'vernyomas_export.csv', rows: 46, fresh: 42, known: 3,
  bad: [{ line: 17, why: 'hiányzik a dátum' }],
  cols: [['Mérés ideje', 'when'], ['SYS (mmHg)', 'sys'], ['DIA (mmHg)', 'dia'], ['Pulzus', 'pulse'], ['Megjegyzés', 'skip']],
  sample: [['2026. aug. 2. 7:12', '121', '78', '66'], ['2026. aug. 3. 7:20', '118', '75', '64'], ['2026. aug. 5. 7:09', '124', '80', '68']]
};
const IMPORTS = [{ name: 'suly_2026_nyar.csv', count: 58, date: '2026-09-02' }];
