import { Injectable, Logger } from '@nestjs/common';
import { DocumentsRepository } from '../documents/documents.repository';
import { LABS_VERSION } from './analytes';
import { LabsRepository } from './labs.repository';
import { normalizeLab } from './normalize-lab';

/** Turns the extracted lab values of a document into trend rows. */
@Injectable()
export class LabsBuilder {
  private readonly logger = new Logger(LabsBuilder.name);

  constructor(
    private readonly documents: DocumentsRepository,
    private readonly labs: LabsRepository,
  ) {}

  async rebuild(userId: string, documentId: string): Promise<void> {
    const document = await this.documents.findById(userId, documentId);
    if (!document) {
      return;
    }
    await this.labs.replace(
      userId,
      documentId,
      LABS_VERSION,
      (document.extraction?.labValues ?? []).map(normalizeLab),
    );
  }

  /** Documents from before lab trends, or after a dictionary change. */
  async rebuildOutdated(): Promise<void> {
    const outdated = await this.labs.outdated(LABS_VERSION);
    for (const { userId, documentId } of outdated) {
      await this.rebuild(userId, documentId);
    }
    if (outdated.length > 0) {
      this.logger.log({ documents: outdated.length }, 'Lab values normalised');
    }
  }
}
