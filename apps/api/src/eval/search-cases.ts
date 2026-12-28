/** Fictional documents and questions for `pnpm eval:search`. */
export interface EvalDocument {
  key: string;
  title: string;
  docType: 'lab' | 'imaging_report' | 'discharge_summary' | 'outpatient_note';
  documentDate: string;
  doctor: string;
  pages: string[];
}

const labTable = (rows: string[]) =>
  [
    '| Vizsgálat | Eredmény | Egység | Referencia |',
    '| --- | --- | --- | --- |',
    ...rows.map((row) => `| ${row} |`),
  ].join('\n');

export const DOCUMENTS: EvalDocument[] = [
  {
    key: 'lab-thyroid',
    title: 'Laborlelet: pajzsmirigy',
    docType: 'lab',
    documentDate: '2026-03-10',
    doctor: 'Dr. Minta Béla',
    pages: [
      `# LABORATÓRIUMI LELET\n\nPélda Labor Kft.\n\n${labTable(['TSH | 6,8 M | mIU/l | 0,4–4,0', 'Szabad T4 | 11,2 | pmol/l | 12–22'])}`,
    ],
  },
  {
    key: 'lab-iron',
    title: 'Laborlelet: vérkép és vas',
    docType: 'lab',
    documentDate: '2026-10-14',
    doctor: 'Dr. Minta Béla',
    pages: [
      `# LABORATÓRIUMI LELET\n\nPélda Labor Kft.\n\n${labTable(['Hemoglobin | 112 A | g/l | 120–155', 'Hematokrit | 0,34 | l/l | 0,36–0,46', 'Fehérvérsejt | 6,4 | G/l | 4,0–10,0'])}`,
      `${labTable(['Ferritin | 9 A | µg/l | 15–150', 'Vas (szérum) | 6,1 A | µmol/l | 9–30'])}\n\nJavaslat: vaspótlás megbeszélése a háziorvossal.`,
    ],
  },
  {
    key: 'lab-lipid',
    title: 'Laborlelet: zsíranyagcsere',
    docType: 'lab',
    documentDate: '2025-05-20',
    doctor: 'Dr. Teszt Tímea',
    pages: [
      `# LABORATÓRIUMI LELET\n\nKitalált Labor Kft.\n\n${labTable(['Összkoleszterin | 6,3 M | mmol/l | 0–5,2', 'LDL-koleszterin | 4,1 M | mmol/l | 0–3,4', 'Triglicerid | 1,9 M | mmol/l | 0–1,7'])}`,
    ],
  },
  {
    key: 'wrist-mr',
    title: 'Csukló MR, jobb oldal',
    docType: 'imaging_report',
    documentDate: '2026-04-22',
    doctor: 'Dr. Próba Tamás',
    pages: [
      '# MR LELET\n\nJobb csukló natív MR vizsgálata.\n\nA nervus medianus a kéztőalagútban megvastagodott, jelfokozódást mutat. Csonteltérés, törés nem látható.\n\nVélemény: carpalis alagút szindróma jelei.',
    ],
  },
  {
    key: 'hand-surgery',
    title: 'Zárójelentés: kéztőalagút-műtét',
    docType: 'discharge_summary',
    documentDate: '2026-06-03',
    doctor: 'Dr. Példa Gábor',
    pages: [
      '# ZÁRÓJELENTÉS\n\nDiagnózis: G5600 Carpalis alagút szindróma, jobb oldal.\n\nA beavatkozás helyi érzéstelenítésben, szövődmény nélkül zajlott.',
      '# OTTHONI TEENDŐK\n\nVarratszedés 12–14 nap múlva. A sebet ne áztassa. Kézsebészeti kontroll 6 hónap múlva javasolt.',
    ],
  },
  {
    key: 'cardio',
    title: 'Kardiológiai ambuláns lap',
    docType: 'outpatient_note',
    documentDate: '2026-01-15',
    doctor: 'Dr. Minta Szilvia',
    pages: [
      '# AMBULÁNS LAP\n\nPanasz: időnként heves szívdobogásérzés, terhelésre fullad.\n\nVérnyomás: 148/92 Hgmm. EKG: sinus ritmus, 78/perc. Szívultrahang: ép billentyűk.\n\nJavaslat: vérnyomásnapló vezetése, kontroll 3 hónap múlva.',
    ],
  },
  {
    key: 'derm',
    title: 'Bőrgyógyászati anyajegyszűrés',
    docType: 'outpatient_note',
    documentDate: '2026-08-30',
    doctor: 'Dr. Fiktív Ágnes',
    pages: [
      '# AMBULÁNS LAP\n\nDermatoszkópos anyajegyszűrés. A háton három, szabályos szerkezetű naevus. Gyanús elváltozás nem látható.\n\nÉves kontroll javasolt.',
    ],
  },
];

export interface EvalCase {
  q: string;
  /** Any of these documents may come first; empty: nothing should be found. */
  expect: string[];
  page?: number;
  kind: 'word' | 'meaning' | 'none';
}

export const CASES: EvalCase[] = [
  { q: 'ferritin', expect: ['lab-iron'], page: 2, kind: 'word' },
  { q: 'ferritint', expect: ['lab-iron'], page: 2, kind: 'word' },
  { q: 'koleszterinem', expect: ['lab-lipid'], kind: 'word' },
  { q: 'G5600', expect: ['hand-surgery'], page: 1, kind: 'word' },
  { q: 'varratszedes', expect: ['hand-surgery'], page: 2, kind: 'word' },
  { q: 'Teszt Tímea', expect: ['lab-lipid'], kind: 'word' },
  { q: 'vernyomas', expect: ['cardio'], kind: 'word' },
  { q: 'TSH', expect: ['lab-thyroid'], kind: 'word' },
  {
    q: 'mikor volt gond a pajzsmirigyemmel?',
    expect: ['lab-thyroid'],
    kind: 'meaning',
  },
  { q: 'magas a vérzsírom', expect: ['lab-lipid'], kind: 'meaning' },
  { q: 'vérszegény vagyok?', expect: ['lab-iron'], kind: 'meaning' },
  {
    q: 'zsibbad a kezem',
    expect: ['wrist-mr', 'hand-surgery'],
    kind: 'meaning',
  },
  { q: 'mit mondott a szívorvos', expect: ['cardio'], kind: 'meaning' },
  { q: 'bőrrák gyanú', expect: ['derm'], kind: 'meaning' },
  {
    q: 'mikor szedik ki a varratokat az operáció után',
    expect: ['hand-surgery'],
    page: 2,
    kind: 'meaning',
  },
  { q: 'carpal tunnel surgery', expect: ['hand-surgery'], kind: 'meaning' },
  { q: 'thyroid test', expect: ['lab-thyroid'], kind: 'meaning' },
  { q: 'autóbiztosítás megújítása', expect: [], kind: 'none' },
  { q: 'pizza recept', expect: [], kind: 'none' },
  { q: 'xyzabc', expect: [], kind: 'none' },
  { q: 'nyaralás horvátországban', expect: [], kind: 'none' },
];
