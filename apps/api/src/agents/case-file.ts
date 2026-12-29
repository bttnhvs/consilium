import { Injectable } from '@nestjs/common';
import type { LabAnalyteDto, ProfileDto } from '@consilium/shared';
import { Clock } from '../common/clock';
import type { DocumentRow } from '../db/schema';
import { DocumentsRepository } from '../modules/documents/documents.repository';
import { LabsService } from '../modules/labs/labs.service';
import {
  MeasurementsService,
  type NewestReading,
} from '../modules/measurements/measurements.service';
import { ProfileService } from '../modules/profile/profile.service';

/** Documents listed for the model; the rest is reachable by nothing. */
const MAX_DOCUMENTS = 100;

/** What every agent of a run knows about the user from the start. */
export interface CaseFile {
  profile: ProfileDto;
  /** By the short id the models know them by. */
  documents: ReadonlyMap<string, DocumentRow>;
  /** Documents that are not processed (yet). */
  unread: number;
  analytes: LabAnalyteDto[];
  /** Kinds of home measurements with the time of the newest reading. */
  measurements: NewestReading[];
  /** When this was read; measurement periods end here for everyone. */
  readAt: Date;
}

/** Read once per question, so the specialists all work from the same state. */
@Injectable()
export class CaseFiles {
  constructor(
    private readonly documents: DocumentsRepository,
    private readonly labs: LabsService,
    private readonly profile: ProfileService,
    private readonly measurements: MeasurementsService,
    private readonly clock: Clock,
  ) {}

  async load(userId: string): Promise<CaseFile> {
    const [rows, analytes, profile, measurements] = await Promise.all([
      this.documents.list(userId),
      this.labs.analytes(userId),
      this.profile.get(userId),
      this.measurements.newest(userId),
    ]);
    const ready = rows
      .filter((row) => row.status === 'ready')
      .slice(0, MAX_DOCUMENTS);
    return {
      profile,
      documents: new Map(ready.map((row, index) => [`D${index + 1}`, row])),
      unread: rows.length - ready.length,
      analytes: analytes.items,
      measurements,
      readAt: this.clock.now(),
    };
  }
}
