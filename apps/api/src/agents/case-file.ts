import { Injectable } from '@nestjs/common';
import type { LabAnalyteDto, ProfileDto } from '@consilium/shared';
import type { DocumentRow } from '../db/schema';
import { DocumentsRepository } from '../modules/documents/documents.repository';
import { LabsService } from '../modules/labs/labs.service';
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
}

/** Read once per question, so the specialists all work from the same state. */
@Injectable()
export class CaseFiles {
  constructor(
    private readonly documents: DocumentsRepository,
    private readonly labs: LabsService,
    private readonly profile: ProfileService,
  ) {}

  async load(userId: string): Promise<CaseFile> {
    const [rows, analytes, profile] = await Promise.all([
      this.documents.list(userId),
      this.labs.analytes(userId),
      this.profile.get(userId),
    ]);
    const ready = rows
      .filter((row) => row.status === 'ready')
      .slice(0, MAX_DOCUMENTS);
    return {
      profile,
      documents: new Map(ready.map((row, index) => [`D${index + 1}`, row])),
      unread: rows.length - ready.length,
      analytes: analytes.items,
    };
  }
}
