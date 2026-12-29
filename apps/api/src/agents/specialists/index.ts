import { cardiologist } from './cardiologist';
import { dermatologist } from './dermatologist';
import { dietitian } from './dietitian';
import { gp } from './gp';
import { handSurgeon } from './hand-surgeon';
import { labAnalyst } from './lab-analyst';
import { pharmacist } from './pharmacist';
import { physio } from './physio';
import { radiologist } from './radiologist';
import type { Specialist } from './specialist.types';

/** Every specialist; a new one is a file here and a line in this list. */
export const SPECIALISTS: readonly Specialist[] = [
  gp,
  labAnalyst,
  dietitian,
  handSurgeon,
  dermatologist,
  radiologist,
  cardiologist,
  pharmacist,
  physio,
];

export const findSpecialist = (id: string | null): Specialist | undefined =>
  SPECIALISTS.find((specialist) => specialist.id === id);
