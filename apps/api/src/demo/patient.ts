import type {
  MeasurementValues,
  ReminderInput,
  SymptomSeverity,
  ProfileBasics,
} from '@consilium/shared';
import type { Text } from './documents';

/** Szabó Eszter, who does not exist (docs/ARCHITECTURE.md, Demó mód). */
export const BASICS: ProfileBasics = {
  birthDate: '1988-04-12',
  sex: 'female',
  heightCm: 168,
  bloodType: 'A+',
};

export const CONDITIONS: {
  name: Text;
  code: string;
  status: 'active' | 'resolved';
  since: number;
  document: string;
}[] = [
  {
    name: { hu: 'Magas vérnyomás', en: 'High blood pressure' },
    code: 'I10',
    status: 'active',
    since: 2026,
    document: 'cardio-2026-02',
  },
  {
    name: { hu: 'D-vitamin-hiány', en: 'Vitamin D deficiency' },
    code: 'E55.9',
    status: 'active',
    since: 2026,
    document: 'gp-2026-03',
  },
  {
    name: {
      hu: 'Kéztőalagút-szindróma, jobb oldal',
      en: 'Carpal tunnel syndrome, right side',
    },
    code: 'G56.0',
    status: 'resolved',
    since: 2025,
    document: 'discharge-2026-06',
  },
];

export const ALLERGIES: {
  substance: Text;
  reaction: Text;
  severity: 'mild' | 'moderate' | 'severe';
}[] = [
  {
    substance: { hu: 'Penicillin', en: 'Penicillin' },
    reaction: { hu: 'bőrkiütés', en: 'skin rash' },
    severity: 'moderate',
  },
  {
    substance: { hu: 'Nyírfapollen', en: 'Birch pollen' },
    reaction: { hu: 'orrfolyás, tüsszögés', en: 'runny nose, sneezing' },
    severity: 'mild',
  },
];

export const MEDICATIONS: {
  name: Text;
  kind: 'drug' | 'supplement';
  ingredient: Text | null;
  dose: Text;
  schedule: Text;
  start: string;
  end: string | null;
}[] = [
  {
    name: { hu: 'Nebivolol', en: 'Nebivolol' },
    kind: 'drug',
    ingredient: { hu: 'nebivolol', en: 'nebivolol' },
    dose: { hu: '2,5 mg', en: '2.5 mg' },
    schedule: { hu: 'reggel', en: 'in the morning' },
    start: '2026-02-19',
    end: null,
  },
  {
    name: { hu: 'D3-vitamin', en: 'Vitamin D3' },
    kind: 'supplement',
    ingredient: { hu: 'kolekalciferol', en: 'cholecalciferol' },
    dose: { hu: '2000 NE', en: '2000 IU' },
    schedule: { hu: 'ebéd közben', en: 'with lunch' },
    start: '2026-03-18',
    end: null,
  },
  {
    name: { hu: 'Magnézium', en: 'Magnesium' },
    kind: 'supplement',
    ingredient: { hu: 'magnézium-citrát', en: 'magnesium citrate' },
    dose: { hu: '200 mg', en: '200 mg' },
    schedule: { hu: 'este', en: 'in the evening' },
    start: '2026-09-28',
    end: null,
  },
  {
    name: { hu: 'Naproxen', en: 'Naproxen' },
    kind: 'drug',
    ingredient: { hu: 'naproxén', en: 'naproxen' },
    dose: { hu: '250 mg', en: '250 mg' },
    schedule: {
      hu: 'fájdalom esetén, a műtét után',
      en: 'for pain, after the surgery',
    },
    start: '2026-06-03',
    end: '2026-06-08',
  },
];

const tired: Text = { hu: 'fáradtság', en: 'tiredness' };
const head: Text = { hu: 'fejfájás', en: 'headache' };
const wrist: Text = { hu: 'csukló', en: 'wrist' };
const sleep: Text = { hu: 'alvás', en: 'sleep' };

export const SYMPTOMS: {
  date: string;
  severity: SymptomSeverity;
  tags: Text[];
  text: Text;
}[] = [
  {
    date: '2026-11-16',
    severity: 'mild',
    tags: [tired],
    text: {
      hu: 'Délután háromkor leültem tíz percre, mert nagyon elálmosodtam. Séta után jobb lett.',
      en: 'I sat down for ten minutes at three because I got very sleepy. It was better after a walk.',
    },
  },
  {
    date: '2026-11-13',
    severity: 'moderate',
    tags: [tired, sleep],
    text: {
      hu: 'Egész nap fáradt voltam. Hat órát aludtam, kétszer felébredtem.',
      en: 'I was tired all day. I slept six hours and woke up twice.',
    },
  },
  {
    date: '2026-11-09',
    severity: 'mild',
    tags: [head],
    text: {
      hu: 'Este enyhe fejfájás, hosszú nap volt a gép előtt. Lefekvésre elmúlt.',
      en: 'A mild headache in the evening after a long day at the computer. Gone by bedtime.',
    },
  },
  {
    date: '2026-11-04',
    severity: 'moderate',
    tags: [tired],
    text: {
      hu: 'A harmadik emeletre felérve kifulladtam, régen ez nem volt így. Pihenés után elmúlt.',
      en: 'I was out of breath by the third floor, which did not use to happen. It passed after a rest.',
    },
  },
  {
    date: '2026-10-29',
    severity: 'mild',
    tags: [wrist],
    text: {
      hu: 'Húzó érzés a hegnél, miután sokat cipeltem. Zsibbadás nem volt.',
      en: 'A pulling feeling at the scar after carrying a lot. No numbness.',
    },
  },
  {
    date: '2026-10-22',
    severity: 'moderate',
    tags: [tired],
    text: {
      hu: 'Délutánra elfogyott az erőm, nehezen figyeltem a megbeszélésen.',
      en: 'I ran out of energy by the afternoon and found it hard to follow the meeting.',
    },
  },
  {
    date: '2026-10-11',
    severity: 'mild',
    tags: [tired, sleep],
    text: {
      hu: 'Nyolc óra alvás után is fáradtan keltem.',
      en: 'I woke up tired even after eight hours of sleep.',
    },
  },
  {
    date: '2026-10-02',
    severity: 'moderate',
    tags: [tired],
    text: {
      hu: 'Ez a hét nehéz, estére teljesen elfáradok.',
      en: 'This week is hard, I am worn out by the evening.',
    },
  },
  {
    date: '2026-09-19',
    severity: 'mild',
    tags: [head],
    text: {
      hu: 'Fejfájás reggel, kávé után elmúlt.',
      en: 'A headache in the morning, gone after coffee.',
    },
  },
  {
    date: '2026-07-02',
    severity: 'mild',
    tags: [wrist],
    text: {
      hu: 'Az éjszakai zsibbadás két hete nem jött vissza. A heg érzékeny.',
      en: 'The numbness at night has not come back for two weeks. The scar is tender.',
    },
  },
  {
    date: '2026-06-09',
    severity: 'moderate',
    tags: [wrist],
    text: {
      hu: 'A műtét helye estére lüktet. Felpolcolva jobb.',
      en: 'The place of the surgery throbs by the evening. Better when I keep it raised.',
    },
  },
  {
    date: '2026-05-20',
    severity: 'severe',
    tags: [wrist, sleep],
    text: {
      hu: 'Háromszor ébredtem fel arra, hogy zsibbad a jobb kezem.',
      en: 'I woke up three times because my right hand had gone numb.',
    },
  },
];

export const REMINDERS: {
  kind: ReminderInput['kind'];
  title: Text;
  note: Text | null;
  due: string;
  repeat: ReminderInput['repeatMonths'];
  done: string | null;
  document: string | null;
}[] = [
  {
    kind: 'checkup',
    title: { hu: 'Kardiológiai kontroll', en: 'Cardiology review' },
    note: {
      hu: 'Vidd az otthoni vérnyomásokat, és említsd meg a fáradtságot.',
      en: 'Bring the blood pressures from home and mention the tiredness.',
    },
    due: '2026-11-18',
    repeat: 0,
    done: null,
    document: 'cardio-2026-02',
  },
  {
    kind: 'checkup',
    title: {
      hu: 'Kézsebészeti kontroll, hat hónap',
      en: 'Hand surgery check-up, six months',
    },
    note: null,
    due: '2026-12-03',
    repeat: 0,
    done: null,
    document: 'discharge-2026-06',
  },
  {
    kind: 'checkup',
    title: {
      hu: 'Vérkép és ferritin ismétlése',
      en: 'Repeat blood count and ferritin',
    },
    note: { hu: 'Éhgyomorra, reggel.', en: 'Fasting, in the morning.' },
    due: '2027-01-11',
    repeat: 0,
    done: null,
    document: 'gp-2026-11',
  },
  {
    kind: 'screening',
    title: { hu: 'Anyajegyszűrés', en: 'Mole check' },
    note: null,
    due: '2027-08-30',
    repeat: 12,
    done: null,
    document: 'derm-2026-08',
  },
  {
    kind: 'screening',
    title: { hu: 'Anyajegyszűrés', en: 'Mole check' },
    note: null,
    due: '2026-08-21',
    repeat: 12,
    done: '2026-08-30',
    document: 'derm-2025-08',
  },
  {
    kind: 'other',
    title: { hu: 'Ellenőrző labor', en: 'Repeat blood test' },
    note: null,
    due: '2026-10-15',
    repeat: 0,
    done: '2026-10-14',
    document: 'gp-2026-03',
  },
];

export interface DemoPlan {
  key: string;
  title: Text;
  note: Text | null;
  start: string;
  end: string | null;
  document: string | null;
  /** Share of the days on which an exercise was done. */
  diligence: number;
  exercises: {
    key: string;
    name: Text;
    amount: Text;
    timesPerDay: number;
    instructions: Text | null;
  }[];
}

export const PLANS: DemoPlan[] = [
  {
    key: 'grip',
    title: {
      hu: 'Szorítóerő-fejlesztés, jobb kéz',
      en: 'Grip strength, right hand',
    },
    note: {
      hu: 'Molnár Réka gyógytornász állította össze októberben.',
      en: 'Put together by Réka Molnár, physiotherapist, in October.',
    },
    start: '2026-10-19',
    end: null,
    document: null,
    diligence: 0.85,
    exercises: [
      {
        key: 'ball',
        name: { hu: 'Puha labda szorítása', en: 'Squeezing a soft ball' },
        amount: { hu: '3 × 10', en: '3 × 10' },
        timesPerDay: 2,
        instructions: {
          hu: 'Lassan szorítsd, tartsd három másodpercig, lassan engedd el.',
          en: 'Squeeze slowly, hold for three seconds, let go slowly.',
        },
      },
      {
        key: 'towel',
        name: { hu: 'Törülközőcsavarás', en: 'Towel twist' },
        amount: { hu: '2 × 8 mindkét irányba', en: '2 × 8 both ways' },
        timesPerDay: 1,
        instructions: null,
      },
      {
        key: 'glide',
        name: { hu: 'Idegcsúsztató gyakorlat', en: 'Nerve gliding' },
        amount: { hu: '5 ismétlés', en: '5 repetitions' },
        timesPerDay: 2,
        instructions: {
          hu: 'Éles fájdalomnál vagy zsibbadásnál hagyd abba.',
          en: 'Stop if there is sharp pain or numbness.',
        },
      },
    ],
  },
  {
    key: 'after-surgery',
    title: {
      hu: 'Gyógytorna a csuklóműtét után',
      en: 'Exercises after the wrist surgery',
    },
    note: null,
    start: '2026-06-22',
    end: '2026-08-02',
    document: 'rehab-2026-06',
    diligence: 0.9,
    exercises: [
      {
        key: 'tendon',
        name: { hu: 'Íncsúsztató gyakorlat', en: 'Tendon gliding' },
        amount: { hu: '10 ismétlés', en: '10 repetitions' },
        timesPerDay: 3,
        instructions: null,
      },
      {
        key: 'circles',
        name: { hu: 'Csuklókörzés, lassan', en: 'Slow wrist circles' },
        amount: { hu: '10 kör mindkét irányba', en: '10 circles both ways' },
        timesPerDay: 2,
        instructions: null,
      },
    ],
  },
];

export const PHOTO_SERIES: {
  key: 'mole' | 'scar';
  title: Text;
  area: Text;
  photos: { date: string; note: Text | null }[];
}[] = [
  {
    key: 'mole',
    title: { hu: 'Anyajegy', en: 'Mole' },
    area: { hu: 'bal váll', en: 'left shoulder' },
    photos: [
      {
        date: '2026-08-30',
        note: {
          hu: 'A szűrés napján. Az orvos 5 mm-nek mérte.',
          en: 'On the day of the check. The doctor measured 5 mm.',
        },
      },
      { date: '2026-09-30', note: null },
      {
        date: '2026-10-31',
        note: { hu: 'Ugyanolyannak látom.', en: 'It looks the same to me.' },
      },
    ],
  },
  {
    key: 'scar',
    title: { hu: 'Műtéti heg', en: 'Surgery scar' },
    area: { hu: 'jobb csukló', en: 'right wrist' },
    photos: [
      {
        date: '2026-06-17',
        note: {
          hu: 'Varratszedés másnapján.',
          en: 'The day after the stitches came out.',
        },
      },
      { date: '2026-07-15', note: null },
      {
        date: '2026-09-12',
        note: {
          hu: 'Halványodik, már nem érzékeny.',
          en: 'Fading, no longer tender.',
        },
      },
    ],
  },
];

export const VISIT_QUESTIONS: Text[] = [
  {
    hu: 'Lehet köze a nebivololnak a fáradtságomhoz?',
    en: 'Could nebivolol have something to do with my tiredness?',
  },
  {
    hu: 'Kell-e foglalkozni azzal, hogy a ferritinem egy év alatt a felére csökkent?',
    en: 'Is it a concern that my ferritin halved in a year?',
  },
];

export const SHARE: { label: string; documents: string[] } = {
  label: 'dr. Helen Marsh',
  documents: ['lab-2026-10', 'blood-2026-02', 'echo-2026-03'],
};

export interface DemoReading {
  key: string;
  at: Date;
  imported: boolean;
  device: string | null;
  values: MeasurementValues;
}

const FIRST_DAY = Date.parse('2026-05-18T00:00:00Z');
const DAYS = 184; // until the demo day
const DAY_MS = 86_400_000;

/** The same "random" number between 0 and 1 for the same place. */
export function noise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Half a year: the pressure settles, the weight goes slowly down. */
export function readings(): DemoReading[] {
  const all: DemoReading[] = [];
  const around = (seed: number, size: number) => (noise(seed) - 0.5) * 2 * size;
  for (let day = 0; day < DAYS; day++) {
    const progress = day / (DAYS - 1);
    // The first weeks came from a file, the rest from the phone.
    const imported = day < 44;
    const at = (hour: number, seed: number) =>
      new Date(
        FIRST_DAY +
          day * DAY_MS +
          hour * 3_600_000 +
          Math.round(noise(seed) * 40) * 60_000,
      );
    const last = day === DAYS - 1;
    for (const evening of [false, true]) {
      const seed = day * 2 + (evening ? 1 : 0);
      // Some are forgotten; the evening of the demo day has not come yet.
      if (last ? evening : noise(seed + 500) < (evening ? 0.55 : 0.2)) continue;
      const busy = day === 128 || day === 161 ? 11 : 0;
      all.push({
        key: `pressure-${seed}`,
        at: at(evening ? 18 : 5, seed),
        imported,
        device: imported ? null : 'OMRON connect',
        values: {
          bp_systolic: Math.round(
            135 - 9 * progress + (evening ? 3 : 0) + around(seed, 6) + busy,
          ),
          bp_diastolic: Math.round(
            86 -
              5 * progress +
              (evening ? 1 : 0) +
              around(seed + 900, 4) +
              busy / 2,
          ),
          heart_rate: Math.round(63 - 4 * progress + around(seed + 300, 5)),
        },
      });
    }
    if (last || noise(day + 7000) < 0.45) {
      all.push({
        key: `weight-${day}`,
        at: at(5, day + 50),
        imported: false,
        device: 'Zepp Life',
        values: {
          weight_kg:
            Math.round((68.6 - 3.1 * progress + around(day + 40, 0.5)) * 10) /
            10,
          body_fat_pct:
            Math.round((30.4 - 1.6 * progress + around(day + 80, 0.4)) * 10) /
            10,
        },
      });
    }
    // The watch is newer: sleep and steps of the last ninety days.
    if (day < DAYS - 90) continue;
    const weekend = [0, 6].includes(at(12, 0).getUTCDay());
    const noon = new Date(FIRST_DAY + day * DAY_MS + 11 * 3_600_000);
    if (last || noise(day + 8000) > 0.06) {
      all.push({
        key: `sleep-${day}`,
        at: at(weekend ? 6 : 4, day + 8100),
        imported: false,
        device: 'Samsung Health',
        values: {
          sleep_minutes: Math.round(
            424 + (weekend ? 42 : 0) + around(day + 8200, 48),
          ),
        },
      });
    }
    if (day === DAYS - 3) {
      all.push({
        key: `nap-${day}`,
        at: new Date(FIRST_DAY + day * DAY_MS + 14 * 3_600_000),
        imported: false,
        device: 'Samsung Health',
        values: { sleep_minutes: 40 },
      });
    }
    if (last || noise(day + 8300) > 0.03) {
      all.push({
        key: `steps-${day}`,
        // The demo day is not over.
        at: last ? at(5, day + 50) : noon,
        imported: false,
        device: null,
        values: {
          steps: last
            ? 1240
            : Math.round(
                7100 + (weekend ? -900 : 0) + around(day + 8400, 2900),
              ),
        },
      });
    }
  }
  return all;
}
