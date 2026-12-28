import type { LabFlag, LabPointDto } from '@consilium/shared';

export function isOutside(flag: LabFlag | null): boolean {
  return flag !== null && flag !== 'normal';
}

export type DatedPoint = LabPointDto & { date: string };

/** Only values with a date can be on a time axis. */
export function datedPoints(points: readonly LabPointDto[]): DatedPoint[] {
  return points.filter((p): p is DatedPoint => p.date !== null);
}

/** The different names on the documents, ignoring case and spacing. */
export function printedNames(points: readonly LabPointDto[]): string[] {
  const names = new Map<string, string>();
  for (const { printed } of points) {
    const key = printed.name.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!names.has(key)) names.set(key, printed.name);
  }
  return [...names.values()];
}

/** Do the laboratories print different ranges for this analyte? */
export function rangesDiffer(points: readonly LabPointDto[]): boolean {
  return new Set(points.map((p) => `${p.refLow}|${p.refHigh}`)).size > 1;
}
