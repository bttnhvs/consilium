import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  LabAnalyteDto,
  LabAnalyteName,
  LabAnalytesDto,
  LabPointDto,
  LabTrendDto,
} from '@consilium/shared';
import { ApiException } from '../../common/errors/api.exception';
import { LabsRepository, type NumericLab } from './labs.repository';
import { analyteName } from './normalize-lab';

@Injectable()
export class LabsService {
  constructor(private readonly repository: LabsRepository) {}

  async analytes(userId: string): Promise<LabAnalytesDto> {
    const rows = await this.repository.numeric(userId);
    return {
      items: toAnalytes(rows),
      documentCount: new Set(rows.map((row) => row.result.documentId)).size,
      institutionCount: new Set(
        rows.flatMap((row) => (row.institution ? [row.institution] : [])),
      ).size,
    };
  }

  /** The agents' get_lab_trend tool will call this too. */
  async trend(userId: string, key: string): Promise<LabTrendDto> {
    const rows = await this.repository.numeric(userId, key);
    const last = rows.at(-1);
    if (!last) {
      throw new ApiException(HttpStatus.NOT_FOUND, 'not_found', 'Not found');
    }
    return {
      key,
      name: nameOf(last),
      unit: last.result.unit,
      points: rows.map(toPoint),
    };
  }
}

/** Out-of-range analytes first, then by name. */
export function toAnalytes(rows: NumericLab[]): LabAnalyteDto[] {
  const byKey = new Map<string, NumericLab[]>();
  for (const row of rows) {
    const key = row.result.analyteKey;
    byKey.set(key, [...(byKey.get(key) ?? []), row]);
  }
  const outside = ({ latest }: LabAnalyteDto) =>
    latest.flag !== null && latest.flag !== 'normal' ? 0 : 1;
  return [...byKey]
    .flatMap(([key, list]): LabAnalyteDto[] => {
      // Undated values are last in the list but cannot be "the latest".
      const latest =
        list.filter((row) => row.date !== null).at(-1) ?? list.at(-1);
      return latest
        ? [
            {
              key,
              name: nameOf(latest),
              unit: latest.result.unit,
              count: list.length,
              latest: toPoint(latest),
            },
          ]
        : [];
    })
    .sort(
      (a, b) =>
        outside(a) - outside(b) || a.name.hu.localeCompare(b.name.hu, 'hu'),
    );
}

export function nameOf({ result }: NumericLab): LabAnalyteName {
  return (
    analyteName(result.analyteKey) ?? {
      hu: result.printedName,
      en: result.printedName,
    }
  );
}

function toPoint(row: NumericLab): LabPointDto {
  const { result } = row;
  const value = result.valueNum ?? 0; // the query returns numeric rows only
  const printedValue = result.printedValue ?? value;
  return {
    documentId: result.documentId,
    documentTitle: row.title ?? row.originalName,
    institution: row.institution,
    page: result.pageNo,
    date: row.date,
    value,
    refLow: result.refLow,
    refHigh: result.refHigh,
    flag: result.flag,
    confidence: result.confidence,
    printed: {
      name: result.printedName,
      value: printedValue,
      unit: result.printedUnit,
    },
    converted: printedValue !== value,
  };
}
