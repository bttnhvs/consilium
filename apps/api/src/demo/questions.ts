import type { Text } from './documents';

export interface DemoQuestion {
  id: string;
  /** Null: the team answers. */
  specialist: string | null;
  text: Text;
}

/** What a visitor can choose from (docs/ux/05-screens.md, Demo). */
export const DEMO_QUESTIONS: DemoQuestion[] = [
  {
    id: 'labs',
    specialist: null,
    text: {
      hu: 'Mit mutat a legutóbbi laborom?',
      en: 'What does my latest blood test show?',
    },
  },
  {
    id: 'tired',
    specialist: null,
    text: {
      hu: 'Miért lehetek fáradt mostanában: a laborom vagy a gyógyszereim miatt?',
      en: 'Why might I be tired lately: my blood test or my medicines?',
    },
  },
  {
    id: 'visit',
    specialist: null,
    text: {
      hu: 'Mire kérdezzek rá a holnapi kardiológiai kontrollon a vérnyomásom és a fáradtságom miatt?',
      en: 'What should I ask at tomorrow’s cardiology review about my blood pressure and tiredness?',
    },
  },
  {
    id: 'pressure',
    specialist: 'cardiologist',
    text: {
      hu: 'Hogyan alakult a vérnyomásom az elmúlt hónapban?',
      en: 'How has my blood pressure been over the past month?',
    },
  },
  {
    id: 'medicines',
    specialist: 'pharmacist',
    text: {
      hu: 'Mire figyeljek a most szedett szereimnél?',
      en: 'What should I watch out for with what I take now?',
    },
  },
  {
    id: 'wrist',
    specialist: 'hand_surgeon',
    text: {
      hu: 'Mit írtak a csuklóm műtétjéről?',
      en: 'What was written about my wrist surgery?',
    },
  },
  {
    id: 'mole',
    specialist: 'dermatologist',
    text: {
      hu: 'Mit írt a bőrgyógyász az anyajegyemről?',
      en: 'What did the dermatologist write about my mole?',
    },
  },
  {
    id: 'repeat',
    specialist: 'gp',
    text: {
      hu: 'Melyik vizsgálatot mikor érdemes megismételni?',
      en: 'Which tests are due to be repeated, and when?',
    },
  },
];
