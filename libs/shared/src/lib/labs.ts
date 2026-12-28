import * as z from 'zod/mini';
import type { Confidence } from './documents';

/** Where a value sits against the range printed by its own laboratory. */
export type LabFlag = 'low' | 'high' | 'normal' | 'abnormal';

/** A known analyte has one name per UI language; others keep the printed one. */
export interface LabAnalyteName {
  hu: string;
  en: string;
}

/** One measured value, in the unit of its trend. */
export interface LabPointDto {
  documentId: string;
  documentTitle: string;
  institution: string | null;
  page: number | null;
  /** Date of the document, YYYY-MM-DD; null until the user adds one. */
  date: string | null;
  value: number;
  refLow: number | null;
  refHigh: number | null;
  flag: LabFlag | null;
  confidence: Confidence;
  /** As printed on the document. */
  printed: { name: string; value: number; unit: string | null };
  /** True when the value was converted from the printed unit. */
  converted: boolean;
}

export interface LabAnalyteDto {
  key: string;
  name: LabAnalyteName;
  unit: string | null;
  count: number;
  latest: LabPointDto;
}

/** GET /labs/analytes */
export interface LabAnalytesDto {
  items: LabAnalyteDto[];
  documentCount: number;
  institutionCount: number;
}

/** GET /labs/trend */
export const labTrendQuerySchema = z.object({
  analyte: z.string().check(z.minLength(1), z.maxLength(200)),
});
export type LabTrendQuery = z.infer<typeof labTrendQuerySchema>;

export interface LabTrendDto {
  key: string;
  name: LabAnalyteName;
  unit: string | null;
  /** Oldest first; values without a date are at the end. */
  points: LabPointDto[];
}
