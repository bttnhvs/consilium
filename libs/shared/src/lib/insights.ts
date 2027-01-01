import * as z from 'zod/mini';
import type { LabAnalyteName, LabFlag } from './labs';
import type { MeasurementValues } from './measurements';

export const insightStatuses = ['new', 'seen', 'dismissed'] as const;
export type InsightStatus = (typeof insightStatuses)[number];

/**
 * Why a value is worth showing, most important first. The server only says
 * what changed; the client words it in the user's language.
 */
export const labChangeReasons = [
  'left_range',
  'big_change',
  'steady',
  'back_in_range',
  'still_outside',
] as const;
export type LabChangeReason = (typeof labChangeReasons)[number];

export interface LabChange {
  key: string;
  name: LabAnalyteName;
  unit: string | null;
  from: number;
  to: number;
  /** Date of the earlier document, YYYY-MM-DD. */
  fromDate: string;
  flag: LabFlag | null;
  reason: LabChangeReason;
  page: number | null;
}

/** What is stored for a lab insight. */
export interface LabInsightData {
  changes: LabChange[];
}

/** One week of home readings next to the week before. */
export interface DigestKind {
  kind: 'blood_pressure' | 'weight';
  count: number;
  average: MeasurementValues;
  /** Null when there was no reading the week before. */
  before: MeasurementValues | null;
  /** Readings at or above the limit that is always worth a note. */
  veryHigh: number;
}

export interface DigestData {
  /** Monday and Sunday, YYYY-MM-DD. */
  from: string;
  to: string;
  readings: DigestKind[];
}

interface InsightBase {
  id: string;
  status: InsightStatus;
  createdAt: string;
}

export interface LabInsightDto extends InsightBase, LabInsightData {
  kind: 'labs';
  documentId: string;
  documentTitle: string;
  documentDate: string | null;
  institution: string | null;
}

export interface DigestInsightDto extends InsightBase, DigestData {
  kind: 'digest';
  /** Open reminders of the next 30 days; only with last week's digest. */
  due: { title: string; dueOn: string }[];
}

export type InsightDto = LabInsightDto | DigestInsightDto;

/** GET /insights: newest first. */
export interface InsightsDto {
  items: InsightDto[];
}

/** PATCH /insights/:id */
export const insightPatchSchema = z.object({
  status: z.enum(['seen', 'dismissed']),
});
export type InsightPatch = z.infer<typeof insightPatchSchema>;
