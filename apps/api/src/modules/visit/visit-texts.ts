import type { Locale } from '@consilium/shared';

const hu = {
  title: 'Összefoglaló orvosi vizitre',
  footer:
    'A páciens saját feljegyzéseiből és feltöltött leleteiből készült a Consilium appban. Nem orvosi dokumentum.',
  sections: {
    questions: 'Kérdéseim',
    basics: 'Alapadatok és allergiák',
    conditions: 'Betegségek, műtétek',
    medications: 'Amit most szedek',
    labs: 'Eltérő laborértékek',
    readings: 'Otthoni mérések, az elmúlt 30 nap átlaga',
    symptoms: 'Tünetek, az elmúlt 30 nap',
  },
  empty: {
    questions: '',
    basics: 'Nincs megadva.',
    conditions: 'Nincs felvéve.',
    medications: 'Nincs felvéve.',
    labs: 'A feltöltött leletek legutóbbi értékei között nincs ilyen.',
    readings: 'Nem volt mérés.',
    symptoms: 'Nincs bejegyzés.',
  },
  born: (date: string, age: number) => `Születési dátum: ${date} (${age} éves)`,
  sex: { female: 'Nem: nő', male: 'Nem: férfi' },
  height: (cm: number) => `Testmagasság: ${cm} cm`,
  bloodType: (type: string) => `Vércsoport: ${type}`,
  allergy: 'Allergia',
  noAllergy: 'Allergia: nincs megadva',
  allergySeverity: { mild: 'enyhe', moderate: 'közepes', severe: 'súlyos' },
  since: (year: number) => `${year} óta`,
  resolved: 'már nem áll fenn',
  range: 'tartomány',
  flags: { low: 'alacsony', high: 'magas', abnormal: 'eltérő' },
  kinds: {
    blood_pressure: 'Vérnyomás',
    pulse: 'Pulzus',
    weight: 'Testsúly',
    body_fat: 'Testzsír',
    sleep: 'Alvás, naponta',
    steps: 'Lépésszám, naponta',
  },
  units: {
    blood_pressure: 'Hgmm',
    pulse: '/perc',
    weight: 'kg',
    body_fat: '%',
    sleep: '',
    steps: 'lépés',
  },
  duration: (hours: number, minutes: number) => `${hours} ó ${minutes} p`,
  readings: (count: number, low: string, high: string) =>
    `${count} mérés, legalacsonyabb ${low}, legmagasabb ${high}`,
  days: (count: number, low: string, high: string) =>
    `${count} nap adatából, legkevesebb ${low}, legtöbb ${high}`,
  symptomSeverity: { mild: 'enyhe', moderate: 'közepes', severe: 'erős' },
  more: (count: number) => `és még ${count}`,
  page: (n: number, of: number) => `${n}. oldal, összesen ${of}`,
};

type Texts = typeof hu;

const en: Texts = {
  title: 'Summary for a doctor’s visit',
  footer:
    'Made in the Consilium app from the patient’s own notes and uploaded documents. Not a medical document.',
  sections: {
    questions: 'My questions',
    basics: 'Basic data and allergies',
    conditions: 'Conditions, operations',
    medications: 'What I take now',
    labs: 'Lab values outside the range',
    readings: 'Home readings, average of the last 30 days',
    symptoms: 'Symptoms, last 30 days',
  },
  empty: {
    questions: '',
    basics: 'Not given.',
    conditions: 'None recorded.',
    medications: 'None recorded.',
    labs: 'None among the latest values of the uploaded documents.',
    readings: 'No readings.',
    symptoms: 'No entries.',
  },
  born: (date, age) => `Date of birth: ${date} (aged ${age})`,
  sex: { female: 'Sex: female', male: 'Sex: male' },
  height: (cm) => `Height: ${cm} cm`,
  bloodType: (type) => `Blood type: ${type}`,
  allergy: 'Allergy',
  noAllergy: 'Allergies: not given',
  allergySeverity: { mild: 'mild', moderate: 'moderate', severe: 'severe' },
  since: (year) => `since ${year}`,
  resolved: 'resolved',
  range: 'range',
  flags: { low: 'low', high: 'high', abnormal: 'abnormal' },
  kinds: {
    blood_pressure: 'Blood pressure',
    pulse: 'Pulse',
    weight: 'Weight',
    body_fat: 'Body fat',
    sleep: 'Sleep per day',
    steps: 'Steps per day',
  },
  units: {
    blood_pressure: 'mmHg',
    pulse: '/min',
    weight: 'kg',
    body_fat: '%',
    sleep: '',
    steps: 'steps',
  },
  duration: (hours, minutes) => `${hours} h ${minutes} min`,
  readings: (count, low, high) =>
    `${count} readings, lowest ${low}, highest ${high}`,
  days: (count, low, high) =>
    `${count} days with data, lowest ${low}, highest ${high}`,
  symptomSeverity: { mild: 'mild', moderate: 'moderate', severe: 'strong' },
  more: (count) => `and ${count} more`,
  page: (n, of) => `Page ${n} of ${of}`,
};

/** The page is set on the server, so its words live here, not in the client. */
export const VISIT_TEXTS: Record<Locale, Texts> = { hu, en };
