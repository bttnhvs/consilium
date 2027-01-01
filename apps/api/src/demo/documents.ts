import type { DocType, Locale, Specialty } from '@consilium/shared';

/** Written in both languages: every visitor meets the patient in theirs. */
export type Text = Record<Locale, string>;

/** Name, value, unit, lower limit, upper limit, page. */
export type DemoLab = [
  name: string,
  value: number,
  unit: string,
  low: number | null,
  high: number | null,
  page: number,
];

export interface DemoDocument {
  key: string;
  title: string;
  type: DocType;
  specialty: Specialty;
  language: Locale;
  date: string;
  institution: string;
  doctor: string;
  /** Markdown, like a transcription. `{labs}` stands for a table of labs. */
  pages: string[];
  summary: Text;
  labs?: DemoLab[];
  diagnoses?: { name: string; icd10: string | null; page?: number }[];
  medications?: {
    name: string;
    dose: string | null;
    schedule: string | null;
    page?: number;
  }[];
  followUps?: { text: string; dueDate: string | null; page?: number }[];
}

const PATIENT = '**Beteg:** Szabó Eszter · **Született:** 1988. 04. 12.';
const PATIENT_EN = '**Patient:** Eszter Szabó · **Date of birth:** 12 Apr 1988';

/**
 * The documents of the demo patient. Every person, place and value here is
 * invented; no real document was used.
 */
export const DEMO_DOCUMENTS: DemoDocument[] = [
  {
    key: 'referral-2025-08',
    title: 'Beutaló: kézsebészet',
    type: 'referral',
    specialty: 'general_practice',
    language: 'hu',
    date: '2025-08-28',
    institution: 'Gesztenyés Háziorvosi Rendelő',
    doctor: 'dr. Lengyel Anna',
    pages: [
      `# BEUTALÓ

${PATIENT}

**Kelt:** 2025. 08. 28.

**Beutalás célja:** kézsebészeti szakvizsgálat

## Panasz

Kb. négy hónapja a jobb kéz hüvelyk-, mutató- és középső ujja éjszakánként zsibbad. Számítógép előtt dolgozik. Sérülés nem volt.

## Iránydiagnózis

Kéztőalagút-szindróma gyanúja, jobb oldal (G56.0)

Kérem a kolléga véleményét és javaslatát.`,
    ],
    diagnoses: [
      { name: 'Kéztőalagút-szindróma gyanúja, jobb oldal', icd10: 'G56.0' },
    ],
    summary: {
      hu: 'Beutaló kézsebészeti vizsgálatra. A jobb kéz három ujja négy hónapja éjszakánként zsibbad. A háziorvos kéztőalagút-szindrómára gyanakszik.',
      en: 'A referral to hand surgery. Three fingers of the right hand have been going numb at night for four months. The GP suspects carpal tunnel syndrome.',
    },
  },
  {
    key: 'derm-2025-08',
    title: 'Bőrgyógyászati anyajegyszűrés',
    type: 'outpatient_note',
    specialty: 'dermatology',
    language: 'hu',
    date: '2025-08-21',
    institution: 'Dermapont Rendelő',
    doctor: 'dr. Fekete Ágnes',
    pages: [
      `# BŐRGYÓGYÁSZATI AMBULÁNS LAP

${PATIENT}

**Vizsgálat napja:** 2025. 08. 21.

## Vizsgálat

Teljes testfelszín dermatoszkópos áttekintése. A bal vállon 4 mm átmérőjű, szabályos szélű, egyenletesen barna anyajegy. A háton elszórtan apró, szabályos anyajegyek.

## Vélemény

Gyanús elváltozás nem látható.

## Javaslat

Fényvédelem. Ellenőrzés egy év múlva.`,
    ],
    followUps: [{ text: 'Anyajegyszűrés egy év múlva', dueDate: '2026-08-21' }],
    summary: {
      hu: 'Az orvos dermatoszkóppal átnézte az anyajegyeket. A bal vállon egy 4 mm-es, szabályos anyajegyet írt le. Gyanús elváltozást nem látott, egy év múlva javasolt ellenőrzést.',
      en: 'The doctor looked over the moles with a dermatoscope. A regular 4 mm mole is described on the left shoulder. Nothing suspicious was seen; a check-up was advised in a year.',
    },
  },
  {
    key: 'lab-2025-09',
    title: 'Laborlelet: rutin ellenőrzés',
    type: 'lab',
    specialty: 'laboratory',
    language: 'hu',
    date: '2025-09-05',
    institution: 'Kelenvölgyi Rendelőintézet',
    doctor: 'dr. Pap Zoltán',
    pages: [
      `# LABORATÓRIUMI LELET

${PATIENT}

**Mintavétel:** 2025. 09. 05. 07:45 · **Beküldő:** dr. Lengyel Anna

{labs}

**Megjegyzés:** A D3-vitamin a referenciatartomány alatt.`,
    ],
    labs: [
      ['Hemoglobin', 131, 'g/l', 120, 155, 1],
      ['Hematokrit', 0.39, 'l/l', 0.36, 0.46, 1],
      ['Ferritin', 34, 'µg/l', 15, 150, 1],
      ['D3-vitamin (25-OH)', 58, 'nmol/l', 75, 250, 1],
      ['TSH', 1.9, 'mIU/l', 0.4, 4, 1],
      ['Összkoleszterin', 4.4, 'mmol/l', null, 5.2, 1],
      ['Glükóz', 4.8, 'mmol/l', 3.9, 6.1, 1],
      ['Kreatinin', 62, 'µmol/l', 45, 84, 1],
    ],
    summary: {
      hu: 'Rutin laborvizsgálat. A D3-vitamin 58 nmol/l, a referenciatartomány alatt van. A többi vizsgált érték a tartományon belül van.',
      en: 'A routine blood test. Vitamin D3 is 58 nmol/l, below the reference range. The other values are within their ranges.',
    },
  },
  {
    key: 'nerve-2025-10',
    title: 'Ideg- és izomvizsgálat (ENG/EMG), jobb kéz',
    type: 'outpatient_note',
    specialty: 'other',
    language: 'hu',
    date: '2025-10-16',
    institution: 'Kelenvölgyi Rendelőintézet',
    doctor: 'dr. Sárközi Márton',
    pages: [
      `# ELEKTROFIZIOLÓGIAI VIZSGÁLAT (ENG/EMG)

${PATIENT}

**Vizsgálat napja:** 2025. 10. 16. · **Oldal:** jobb

| Mért adat | Eredmény | Referencia |
| --- | --- | --- |
| Nervus medianus, distalis motoros latencia | 5,1 ms | 4,2 ms alatt |
| Nervus medianus, érző vezetési sebesség | 38 m/s | 50 m/s felett |
| Nervus ulnaris, érző vezetési sebesség | 58 m/s | 50 m/s felett |

## Vélemény

A nervus medianus vezetése a jobb csuklónál közepes fokban lassult. Az eltérés kéztőalagút-szindrómának megfelel. A nervus ulnaris vezetése rendben.`,
    ],
    diagnoses: [{ name: 'Kéztőalagút-szindróma, jobb oldal', icd10: 'G56.0' }],
    summary: {
      hu: 'A vizsgálat a jobb kéz idegeinek vezetését mérte. A középideg vezetése a csuklónál közepes fokban lassult, ami kéztőalagút-szindrómának felel meg. A singcsonti ideg rendben van.',
      en: 'The test measured how the nerves of the right hand conduct. The median nerve is moderately slowed at the wrist, which fits carpal tunnel syndrome. The ulnar nerve is fine.',
    },
  },
  {
    key: 'hand-2025-11',
    title: 'Kézsebészeti szakvélemény',
    type: 'outpatient_note',
    specialty: 'hand_surgery',
    language: 'hu',
    date: '2025-11-12',
    institution: 'Duna-parti Kézsebészet',
    doctor: 'dr. Kertész Gábor',
    pages: [
      `# KÉZSEBÉSZETI AMBULÁNS LAP

${PATIENT}

**Vizsgálat napja:** 2025. 11. 12.

## Panasz

Jobb kéz I–III. ujjának éjszakai zsibbadása. Az ENG vizsgálat közepes fokú vezetési lassulást írt le.

## Vizsgálat

Phalen-próba jobb oldalon pozitív. A hüvelykujjpárna izomzata megtartott, a szorítóerő jobb oldalon 24 kg, bal oldalon 27 kg.

## Diagnózis

Kéztőalagút-szindróma, jobb oldal (G56.0)

## Javaslat

Éjszakai csuklórögzítő három hónapig. Ha a panasz megmarad, MR vizsgálat és a műtét megbeszélése.`,
    ],
    diagnoses: [{ name: 'Kéztőalagút-szindróma, jobb oldal', icd10: 'G56.0' }],
    summary: {
      hu: 'A kézsebész kéztőalagút-szindrómát állapított meg a jobb oldalon. Három hónapra éjszakai csuklórögzítőt javasolt. Ha a zsibbadás megmarad, MR vizsgálat és műtét jöhet szóba.',
      en: 'The hand surgeon found carpal tunnel syndrome on the right side. A wrist splint at night was advised for three months. If the numbness stays, an MRI and surgery are to be discussed.',
    },
  },
  {
    key: 'gyn-2026-01',
    title: 'Nőgyógyászati szűrés: citológia',
    type: 'outpatient_note',
    specialty: 'other',
    language: 'hu',
    date: '2026-01-20',
    institution: 'Liget Nőgyógyászati Rendelő',
    doctor: 'dr. Orbán Katalin',
    pages: [
      `# CITOLÓGIAI LELET

${PATIENT}

**Mintavétel:** 2026. 01. 20.

## Eredmény

Kóros sejt nem látható (NILM). A minta értékelhető.

## Javaslat

Következő szűrés három év múlva.`,
    ],
    followUps: [{ text: 'Citológiai szűrés', dueDate: '2029-01-20' }],
    summary: {
      hu: 'Méhnyakszűrés eredménye: kóros sejt nem látható. A következő szűrést három év múlva javasolják.',
      en: 'The result of a cervical screening: no abnormal cells were seen. The next screening is advised in three years.',
    },
  },
  {
    key: 'cardio-2026-02',
    title: 'Cardiology consultation',
    type: 'outpatient_note',
    specialty: 'cardiology',
    language: 'en',
    date: '2026-02-18',
    institution: 'Riverside International Clinic, Budapest',
    doctor: 'Dr Helen Marsh',
    pages: [
      `# CARDIOLOGY CONSULTATION

${PATIENT_EN}

**Date:** 18 February 2026

## Reason for visit

Blood pressure readings of 140–148 / 90–95 mmHg at home for three months. Father has high blood pressure. No chest pain, no shortness of breath.

## Findings

Blood pressure 146/92 mmHg, heart rate 78/min. Heart sounds normal. ECG: sinus rhythm, no abnormality.

## Diagnosis

Essential hypertension (I10)

## Plan

Nebivolol 2.5 mg once daily in the morning. Measure blood pressure at home, morning and evening. Target below 135/85 mmHg at home.`,
      `# CARDIOLOGY CONSULTATION, page 2

${PATIENT_EN}

## Requested tests

Echocardiography, lipid profile, potassium, creatinine.

## Follow-up

Review in 9 months with the home readings. Tiredness and a slow pulse are known side effects of nebivolol: please mention them at the next visit if they occur.`,
    ],
    diagnoses: [{ name: 'Essential hypertension', icd10: 'I10' }],
    medications: [
      { name: 'Nebivolol', dose: '2.5 mg', schedule: 'once daily, morning' },
    ],
    followUps: [
      {
        text: 'Cardiology review with home readings',
        dueDate: '2026-11-18',
        page: 2,
      },
    ],
    summary: {
      hu: 'A kardiológus magas vérnyomást állapított meg, és napi 2,5 mg nebivololt írt fel. Otthon 135/85 alatti értéket jelölt meg célként. Kilenc hónap múlva kontrollt kért az otthoni mérésekkel.',
      en: 'The cardiologist diagnosed high blood pressure and prescribed nebivolol 2.5 mg a day. The target at home is below 135/85. A review with the home readings was asked for in nine months.',
    },
  },
  {
    key: 'blood-2026-02',
    title: 'Blood test report: lipids and kidney function',
    type: 'lab',
    specialty: 'laboratory',
    language: 'en',
    date: '2026-02-20',
    institution: 'Riverside International Clinic, Budapest',
    doctor: 'Dr Helen Marsh',
    pages: [
      `# BLOOD TEST REPORT

${PATIENT_EN}

**Collected:** 20 February 2026, 08:10, fasting

{labs}

**Comment:** All results are within the reference range.`,
    ],
    labs: [
      ['Total cholesterol', 4.5, 'mmol/l', null, 5.2, 1],
      ['LDL cholesterol', 2.6, 'mmol/l', null, 3, 1],
      ['HDL cholesterol', 1.5, 'mmol/l', 1.2, null, 1],
      ['Triglycerides', 1, 'mmol/l', null, 1.7, 1],
      ['Potassium', 4.4, 'mmol/l', 3.5, 5.1, 1],
      ['Creatinine', 63, 'µmol/l', 45, 84, 1],
      ['HbA1c', 5.3, '%', 4, 5.6, 1],
    ],
    summary: {
      hu: 'Vérzsírok, vesefunkció és hosszú távú vércukor. Minden eredmény a referenciatartományon belül van. Az LDL-koleszterin 2,6 mmol/l.',
      en: 'Blood lipids, kidney function and long-term blood sugar. Every result is within its reference range. LDL cholesterol is 2.6 mmol/l.',
    },
  },
  {
    key: 'echo-2026-03',
    title: 'Echocardiography report',
    type: 'imaging_report',
    specialty: 'cardiology',
    language: 'en',
    date: '2026-03-04',
    institution: 'Riverside International Clinic, Budapest',
    doctor: 'Dr Helen Marsh',
    pages: [
      `# ECHOCARDIOGRAPHY REPORT

${PATIENT_EN}

**Date:** 4 March 2026

| Measurement | Result | Reference |
| --- | --- | --- |
| Ejection fraction | 63% | 55–70% |
| Septal wall thickness | 9 mm | 6–10 mm |
| Left atrium | 34 mm | 27–38 mm |

## Conclusion

Normal size and function of both ventricles. No significant valve disease. No sign of thickening from high blood pressure.`,
    ],
    summary: {
      hu: 'Szívultrahang. Mindkét kamra mérete és működése rendben van, jelentős billentyűhiba nem látható. A magas vérnyomásra utaló falvastagodás nincs.',
      en: 'A heart ultrasound. Both ventricles have a normal size and function, and there is no significant valve disease. There is no thickening from high blood pressure.',
    },
  },
  {
    key: 'lab-2026-03',
    title: 'Laborlelet: vérkép, vas, D-vitamin',
    type: 'lab',
    specialty: 'laboratory',
    language: 'hu',
    date: '2026-03-10',
    institution: 'Belvárosi Labor Kft.',
    doctor: 'dr. Halász Judit',
    pages: [
      `# LABORATÓRIUMI LELET

${PATIENT}

**Mintavétel:** 2026. 03. 10. 07:30 · **Beküldő:** dr. Lengyel Anna

{labs}

**Megjegyzés:** A 25-OH-D-vitamin a referenciatartomány alatt.`,
    ],
    labs: [
      ['Hemoglobin', 127, 'g/l', 120, 155, 1],
      ['Hematokrit', 0.38, 'l/l', 0.36, 0.46, 1],
      ['Ferritin', 22, 'µg/l', 15, 150, 1],
      ['25-OH-D-vitamin', 41, 'nmol/l', 75, 250, 1],
      ['TSH', 2.2, 'mIU/l', 0.4, 4, 1],
      ['B12-vitamin', 342, 'pmol/l', 145, 637, 1],
      ['CRP', 1.8, 'mg/l', null, 5, 1],
    ],
    summary: {
      hu: 'A 25-OH-D-vitamin 41 nmol/l, a referenciatartomány alatt. A ferritin 22 µg/l, a tartomány alsó részén. A vérkép vizsgált elemei a tartományon belül vannak.',
      en: 'Vitamin D (25-OH) is 41 nmol/l, below the reference range. Ferritin is 22 µg/l, in the lower part of its range. The blood count values are within their ranges.',
    },
  },
  {
    key: 'gp-2026-03',
    title: 'Háziorvosi ellátási lap: D-vitamin-hiány',
    type: 'outpatient_note',
    specialty: 'general_practice',
    language: 'hu',
    date: '2026-03-17',
    institution: 'Gesztenyés Háziorvosi Rendelő',
    doctor: 'dr. Lengyel Anna',
    pages: [
      `# HÁZIORVOSI ELLÁTÁSI LAP

${PATIENT}

**Dátum:** 2026. 03. 17.

## Megbeszélt lelet

2026. 03. 10-i labor: 25-OH-D-vitamin 41 nmol/l, alacsony. Ferritin 22 µg/l.

## Diagnózis

D-vitamin-hiány (E55.9)

## Teendő

D3-vitamin 2000 NE naponta, étkezés közben. Ellenőrző labor ősszel (D-vitamin, vérkép, ferritin).`,
    ],
    diagnoses: [{ name: 'D-vitamin-hiány', icd10: 'E55.9' }],
    medications: [
      {
        name: 'D3-vitamin',
        dose: '2000 NE',
        schedule: 'naponta, étkezés közben',
      },
    ],
    followUps: [
      {
        text: 'Ellenőrző labor: D-vitamin, vérkép, ferritin',
        dueDate: '2026-10-15',
      },
    ],
    summary: {
      hu: 'A háziorvos a márciusi labor alapján D-vitamin-hiányt állapított meg. Napi 2000 NE D3-vitamint javasolt étkezés közben. Őszre ellenőrző labort kért.',
      en: 'Based on the March blood test the GP noted a vitamin D deficiency. She advised 2000 IU of vitamin D3 a day with a meal. A repeat blood test was asked for in the autumn.',
    },
  },
  {
    key: 'mri-2026-04',
    title: 'Csukló MR, jobb oldal',
    type: 'imaging_report',
    specialty: 'radiology',
    language: 'hu',
    date: '2026-04-22',
    institution: 'Újhegyi Diagnosztikai Központ',
    doctor: 'dr. Varga Tamás',
    pages: [
      `# MR VIZSGÁLAT LELETE

${PATIENT}

**Vizsgálat napja:** 2026. 04. 22. · **Régió:** jobb csukló, natív

## Leírás

A nervus medianus a kéztőalagút bemeneténél megvastagodott, keresztmetszete 14 mm². A kéztőalagútban térfoglalás nem látható. Az inak lefutása szabályos, körülöttük kevés folyadék. Csonteltérés nem ábrázolódik.

## Vélemény

A kép jobb oldali kéztőalagút-szindrómával összeegyeztethető. Térfoglalás nem igazolható.`,
    ],
    diagnoses: [{ name: 'Kéztőalagút-szindróma, jobb oldal', icd10: 'G56.0' }],
    summary: {
      hu: 'A jobb csukló MR-je a középideg megvastagodását mutatja a kéztőalagút bemeneténél. Térfoglalás és csonteltérés nem látható. A kép kéztőalagút-szindrómával egyeztethető össze.',
      en: 'The MRI of the right wrist shows a thickened median nerve at the entrance of the carpal tunnel. No mass and no bone abnormality is seen. The picture is consistent with carpal tunnel syndrome.',
    },
  },
  {
    key: 'eye-2026-05',
    title: 'Eye examination',
    type: 'outpatient_note',
    specialty: 'other',
    language: 'en',
    date: '2026-05-06',
    institution: 'Riverside International Clinic, Budapest',
    doctor: 'Dr Owen Pryce',
    pages: [
      `# EYE EXAMINATION

${PATIENT_EN}

**Date:** 6 May 2026

## Findings

| | Right | Left |
| --- | --- | --- |
| Visual acuity with glasses | 1.0 | 1.0 |
| Glasses | -1.25 D | -1.50 D |
| Eye pressure | 15 mmHg | 16 mmHg |

Retina: healthy, no change from high blood pressure.

## Advice

Regular breaks at the computer. Next examination in two years.`,
    ],
    followUps: [{ text: 'Eye examination', dueDate: '2028-05-06' }],
    summary: {
      hu: 'Szemvizsgálat. Szemüveggel mindkét szem látása teljes, a szemnyomás rendben van. A szemfenéken nincs magas vérnyomásra utaló változás. Két év múlva javasolt újabb vizsgálat.',
      en: 'An eye examination. With glasses both eyes see fully, and the eye pressure is normal. The retina shows no change from high blood pressure. The next examination is advised in two years.',
    },
  },
  {
    key: 'discharge-2026-06',
    title: 'Zárójelentés: kéztőalagút-műtét, jobb kéz',
    type: 'discharge_summary',
    specialty: 'hand_surgery',
    language: 'hu',
    date: '2026-06-03',
    institution: 'Duna-parti Kézsebészet',
    doctor: 'dr. Kertész Gábor',
    pages: [
      `# ZÁRÓJELENTÉS

${PATIENT}

**Felvétel és elbocsátás:** 2026. 06. 03. (egynapos ellátás)

## Diagnózis

Kéztőalagút-szindróma, jobb oldal (G56.0)

## Műtét

Jobb oldali kéztőalagút-felszabadítás helyi érzéstelenítésben. A harántszalagot átvágtuk, a nervus medianus összenyomatása megszűnt. Szövődmény nem volt.

## Ismert allergia

Penicillin (bőrkiütés)`,
      `# ZÁRÓJELENTÉS, 2. oldal

${PATIENT}

## Otthoni teendők

A kötés 48 óráig maradjon szárazon. Az ujjak mozgatása az első naptól megengedett. Hat hétig 2 kg-nál nehezebb tárgyat ne emeljen a jobb kezével.

## Gyógyszer

Naproxen 250 mg, fájdalom esetén, legfeljebb napi kétszer, öt napig.

## Kontroll

Varratszedés 12–14 nap múlva. Kézsebészeti kontroll hat hét, majd hat hónap múlva.

**Figyelmeztető jelek:** láz, erősödő fájdalom, váladékozó seb vagy újra jelentkező zsibbadás esetén jelentkezzen a rendelőben.`,
    ],
    diagnoses: [{ name: 'Kéztőalagút-szindróma, jobb oldal', icd10: 'G56.0' }],
    medications: [
      {
        name: 'Naproxen',
        dose: '250 mg',
        schedule: 'fájdalom esetén, legfeljebb napi kétszer, öt napig',
        page: 2,
      },
    ],
    followUps: [
      { text: 'Varratszedés', dueDate: '2026-06-16', page: 2 },
      {
        text: 'Kézsebészeti kontroll hat hónap múlva',
        dueDate: '2026-12-03',
        page: 2,
      },
    ],
    summary: {
      hu: 'Jobb oldali kéztőalagút-műtét egynapos ellátásban, szövődmény nélkül. Hat hétig 2 kg-nál nehezebbet nem szabadott emelni. Kontrollt hat hétre és hat hónapra kértek.',
      en: 'Carpal tunnel surgery on the right hand as a day case, without complications. Nothing above 2 kg was to be lifted for six weeks. Check-ups were asked for at six weeks and at six months.',
    },
  },
  {
    key: 'rehab-2026-06',
    title: 'Gyógytorna terv: jobb csukló',
    type: 'other',
    specialty: 'physiotherapy',
    language: 'hu',
    date: '2026-06-20',
    institution: 'Duna-parti Kézsebészet',
    doctor: 'Molnár Réka gyógytornász',
    pages: [
      `# GYÓGYTORNA TERV

${PATIENT}

**Kelt:** 2026. 06. 20. · **Időtartam:** hat hét

| Gyakorlat | Mennyiség | Naponta |
| --- | --- | --- |
| Íncsúsztató gyakorlat | 10 ismétlés | 3-szor |
| Idegcsúsztató gyakorlat | 5 ismétlés | 2-szer |
| Csuklókörzés, lassan | 10 kör mindkét irányba | 2-szer |

A gyakorlatok enyhe húzó érzést okozhatnak. Éles fájdalom vagy erősödő zsibbadás esetén abba kell hagyni, és jelezni kell.`,
    ],
    summary: {
      hu: 'Hathetes gyógytorna terv a jobb csukló műtétje után. Három gyakorlatot ír elő: íncsúsztatás, idegcsúsztatás és csuklókörzés. Éles fájdalom esetén abba kell hagyni.',
      en: 'A six-week exercise plan after the surgery on the right wrist. It has three exercises: tendon gliding, nerve gliding and wrist circles. They are to be stopped if there is sharp pain.',
    },
  },
  {
    key: 'hand-2026-07',
    title: 'Kézsebészeti kontroll, hat héttel a műtét után',
    type: 'outpatient_note',
    specialty: 'hand_surgery',
    language: 'hu',
    date: '2026-07-15',
    institution: 'Duna-parti Kézsebészet',
    doctor: 'dr. Kertész Gábor',
    pages: [
      `# KÉZSEBÉSZETI KONTROLL

${PATIENT}

**Vizsgálat napja:** 2026. 07. 15.

## Állapot

Az éjszakai zsibbadás megszűnt. A heg záródott, kissé érzékeny. A csukló mozgása teljes. Szorítóerő jobb oldalon 19 kg, bal oldalon 27 kg.

## Javaslat

A terhelés fokozatosan növelhető. Szorítóerő-fejlesztés gyógytornász irányításával. Következő kontroll 2026 decemberében.`,
    ],
    followUps: [{ text: 'Kézsebészeti kontroll', dueDate: '2026-12-03' }],
    summary: {
      hu: 'Hat héttel a műtét után a zsibbadás megszűnt, a seb begyógyult. A jobb kéz szorítóereje 19 kg, a balé 27 kg. A terhelés fokozatosan növelhető, kontroll decemberben.',
      en: 'Six weeks after the surgery the numbness is gone and the wound has healed. Grip strength is 19 kg on the right and 27 kg on the left. The load may be raised step by step; the next check-up is in December.',
    },
  },
  {
    key: 'derm-2026-08',
    title: 'Bőrgyógyászati anyajegyszűrés',
    type: 'outpatient_note',
    specialty: 'dermatology',
    language: 'hu',
    date: '2026-08-30',
    institution: 'Dermapont Rendelő',
    doctor: 'dr. Fekete Ágnes',
    pages: [
      `# BŐRGYÓGYÁSZATI AMBULÁNS LAP

${PATIENT}

**Vizsgálat napja:** 2026. 08. 30.

## Vizsgálat

Dermatoszkópos anyajegyszűrés. A bal vállon lévő anyajegy 5 mm (egy éve 4 mm), széle szabályos, színe egyenletesen barna. Új anyajegy nem látható.

## Vélemény

Gyanús elváltozás nem látható. A bal vállon lévő anyajegy megfigyelése javasolt.

## Javaslat

Kontroll 12 hónap múlva. Havonta egy fénykép a bal vállról. Ha az anyajegy alakja, széle vagy színe változik, viszket vagy vérzik, korábban jelentkezzen.`,
    ],
    followUps: [
      { text: 'Anyajegyszűrés 12 hónap múlva', dueDate: '2027-08-30' },
    ],
    summary: {
      hu: 'A bal vállon lévő anyajegy 5 mm, egy éve 4 mm volt. Széle szabályos, színe egyenletes, az orvos gyanús elváltozást nem látott. Havonta fényképet és 12 hónap múlva kontrollt javasolt.',
      en: 'The mole on the left shoulder is 5 mm; a year ago it was 4 mm. Its edge is regular and its colour even, and the doctor saw nothing suspicious. She advised a photo every month and a check-up in 12 months.',
    },
  },
  {
    key: 'lab-2026-10',
    title: 'Laborlelet: vérkép, vas, D-vitamin',
    type: 'lab',
    specialty: 'laboratory',
    language: 'hu',
    date: '2026-10-14',
    institution: 'Belvárosi Labor Kft.',
    doctor: 'dr. Halász Judit',
    pages: [
      `# LABORATÓRIUMI LELET

${PATIENT}

**Mintavétel:** 2026. 10. 14. 07:20 · **Beküldő:** dr. Lengyel Anna

## Vérkép, vas, vitamin

{labs}

**Megjegyzés:** A 25-OH-D-vitamin a referenciatartomány alatt. A ferritin a tartomány alsó határán.`,
      `# LABORATÓRIUMI LELET, 2. oldal

${PATIENT}

## Hormon, ionok, anyagcsere

{labs}

**Megjegyzés:** Ezen az oldalon minden eredmény a referenciatartományon belül van.`,
    ],
    labs: [
      ['Hemoglobin', 121, 'g/l', 120, 155, 1],
      ['Hematokrit', 0.37, 'l/l', 0.36, 0.46, 1],
      ['MCV', 82, 'fl', 80, 96, 1],
      ['Vas (szérum)', 9.8, 'µmol/l', 9, 30, 1],
      ['Ferritin', 15, 'µg/l', 15, 150, 1],
      ['25-OH-D-vitamin', 38, 'nmol/l', 75, 250, 1],
      ['TSH', 2.4, 'mIU/l', 0.4, 4, 2],
      ['B12-vitamin', 318, 'pmol/l', 145, 637, 2],
      ['Kálium', 4.3, 'mmol/l', 3.5, 5.1, 2],
      ['Kreatinin', 64, 'µmol/l', 45, 84, 2],
      ['Glükóz', 5, 'mmol/l', 3.9, 6.1, 2],
      ['Összkoleszterin', 4.6, 'mmol/l', null, 5.2, 2],
      ['CRP', 1.7, 'mg/l', null, 5, 2],
    ],
    summary: {
      hu: 'A 25-OH-D-vitamin 38 nmol/l, a referenciatartomány alatt. A ferritin 15 µg/l, éppen a tartomány alsó határán. A vérkép többi eleme és a TSH a tartományon belül van.',
      en: 'Vitamin D (25-OH) is 38 nmol/l, below the reference range. Ferritin is 15 µg/l, right at the lower limit. The rest of the blood count and the TSH are within their ranges.',
    },
  },
  {
    key: 'gp-2026-11',
    title: 'Háziorvosi ellátási lap: fáradtság',
    type: 'outpatient_note',
    specialty: 'general_practice',
    language: 'hu',
    date: '2026-11-05',
    institution: 'Gesztenyés Háziorvosi Rendelő',
    doctor: 'dr. Lengyel Anna',
    pages: [
      `# HÁZIORVOSI ELLÁTÁSI LAP

${PATIENT}

**Dátum:** 2026. 11. 05.

## Panasz

Hat hete fáradékony, délutánonként nehezen koncentrál. Láz, fogyás, mellkasi panasz nincs. Alvása 6 óra körül.

## Megbeszélt lelet

2026. 10. 14-i labor: ferritin 15 µg/l, a tartomány alsó határán, egy éve 34 µg/l volt. 25-OH-D-vitamin 38 nmol/l.

## Teendő

Ellenőrző vérkép és ferritin 2027 januárjában. A D-vitamin szedésének rendszerességét megbeszéltük. Kardiológiai kontroll novemberben esedékes, ott a fáradtságot is említse meg.`,
    ],
    followUps: [
      { text: 'Ellenőrző vérkép és ferritin', dueDate: '2027-01-11' },
    ],
    summary: {
      hu: 'A háziorvos a hat hete tartó fáradtság miatt nézte át a leleteket. A ferritin egy év alatt 34-ről 15 µg/l-re csökkent. Januárra ellenőrző vérképet és ferritint kért, és a novemberi kardiológiai kontrollra is felhívta a figyelmet.',
      en: 'The GP went over the results because of six weeks of tiredness. Ferritin fell from 34 to 15 µg/l in a year. She asked for a repeat blood count and ferritin in January, and reminded of the cardiology review in November.',
    },
  },
];
