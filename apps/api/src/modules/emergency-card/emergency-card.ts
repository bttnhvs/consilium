import type {
  EmergencyCardDto,
  EmergencyRow,
  ProfileDto,
} from '@consilium/shared';

const LABELS: Record<EmergencyRow, { hu: string; en: string }> = {
  born: { hu: 'Született', en: 'Born' },
  allergies: { hu: 'Allergia', en: 'Allergies' },
  medications: { hu: 'Gyógyszerek', en: 'Medication' },
  conditions: { hu: 'Betegségek', en: 'Conditions' },
  bloodType: { hu: 'Vércsoport', en: 'Blood type' },
};

/** Says that nothing was given; never that there is none. */
const NOT_GIVEN = 'Nincs megadva / Not given';
const RESOLVED = 'már nem áll fenn / resolved';
const SEVERITY = {
  mild: 'enyhe / mild',
  moderate: 'közepes / moderate',
  severe: 'súlyos / severe',
};

/** "name (a, b)", without the brackets when there is nothing in them. */
const withNote = (text: string, ...notes: (string | null | false)[]) => {
  const given = notes.filter(Boolean).join(', ');
  return given ? `${text} (${given})` : text;
};

/**
 * The words of the card from the profile. Nothing is left out to save
 * space: a missing allergy or medicine could mislead. Dates are in the
 * form that reads the same in both languages.
 */
export function emergencyCard(
  profile: ProfileDto,
  today: string,
): EmergencyCardDto {
  const lines: Record<EmergencyRow, string[]> = {
    born: profile.birthDate ? [profile.birthDate] : [],
    allergies: profile.allergies.map(({ substance, reaction, severity }) =>
      withNote(substance, reaction, severity && SEVERITY[severity]),
    ),
    medications: profile.medications
      .filter(({ endDate }) => !endDate || endDate >= today)
      .map(({ name, activeIngredient, dose, schedule }) =>
        [withNote(name, activeIngredient), dose, schedule]
          .filter(Boolean)
          .join(', '),
      ),
    conditions: profile.conditions.map(({ name, sinceYear, status }) =>
      withNote(
        name,
        sinceYear !== null && String(sinceYear),
        status === 'resolved' && RESOLVED,
      ),
    ),
    bloodType: profile.bloodType
      ? [withNote(profile.bloodType, 'saját közlés / self-reported')]
      : [],
  };
  return {
    title: { hu: 'Sürgősségi adatok', en: 'Emergency information' },
    name: { hu: 'Név', en: 'Name' },
    rows: (Object.keys(LABELS) as EmergencyRow[]).map((row) => ({
      row,
      label: LABELS[row],
      lines: lines[row].length ? lines[row] : [NOT_GIVEN],
    })),
    contact: { hu: 'Értesítendő', en: 'Contact' },
    footer: {
      hu: 'A páciens saját adataiból, nem orvosi dokumentum.',
      en: 'From the patient’s own records, not a medical document.',
    },
    date: today,
  };
}
