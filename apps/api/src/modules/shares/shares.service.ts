import { createHash, randomBytes } from 'node:crypto';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import type {
  DocumentFileDto,
  PublicShareDto,
  ShareCreatedDto,
  ShareDto,
  ShareInput,
  SharesDto,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { ApiException } from '../../common/errors/api.exception';
import { found } from '../../common/errors/found';
import type { ShareLinkRow } from '../../db/schema';
import { DocumentsService } from '../documents/documents.service';
import { SharesRepository } from './shares.repository';

const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

const DAY_MS = 86_400_000;

@Injectable()
export class SharesService {
  private readonly logger = new Logger(SharesService.name);

  constructor(
    private readonly shares: SharesRepository,
    private readonly documents: DocumentsService,
    private readonly clock: Clock,
  ) {}

  async list(userId: string): Promise<SharesDto> {
    const rows = await this.shares.list(userId);
    const shown = await this.shares.documents(userId, [
      ...new Set(rows.flatMap(({ documentIds }) => documentIds)),
    ]);
    const now = this.clock.now();
    return {
      items: rows.map((row) => ({
        id: row.id,
        label: row.label,
        documents: shown
          .filter(({ id }) => row.documentIds.includes(id))
          .map(({ id, title }) => ({ id, title })),
        state: stateOf(row, now),
        expiresAt: row.expiresAt.toISOString(),
        openedCount: row.openedCount,
      })),
    };
  }

  async create(userId: string, input: ShareInput): Promise<ShareCreatedDto> {
    const ids = [...new Set(input.documentIds)];
    const own = await this.shares.documents(userId, ids);
    if (own.length !== ids.length) throw notFound();
    // 256 bits: cannot be guessed, so a plain hash is enough to store.
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(
      this.clock.now().getTime() + input.days * DAY_MS,
    );
    await this.shares.insert({
      userId,
      tokenHash: hash(token),
      label: input.label,
      documentIds: ids,
      expiresAt,
    });
    this.logger.log({ documents: ids.length, days: input.days }, 'Link shared');
    return { token, expiresAt: expiresAt.toISOString() };
  }

  async revoke(userId: string, id: string): Promise<void> {
    found(await this.shares.revoke(userId, id, this.clock.now()));
  }

  async open(token: string): Promise<PublicShareDto> {
    const share = await this.live(token);
    const documents = await this.shares.documents(
      share.userId,
      share.documentIds,
    );
    if (documents.length === 0) throw notFound();
    await this.shares.countOpening(share.userId, share.id, this.clock.now());
    return { expiresAt: share.expiresAt.toISOString(), documents };
  }

  /** The same five-minute link the owner gets, for a shared document only. */
  async file(token: string, documentId: string): Promise<DocumentFileDto> {
    const share = await this.live(token);
    if (!share.documentIds.includes(documentId)) throw notFound();
    return this.documents.fileLink(share.userId, documentId);
  }

  private async live(token: string): Promise<ShareLinkRow> {
    const share = await this.shares.findLive(hash(token), this.clock.now());
    // Expired, revoked and never existed look the same from outside.
    if (!share) throw notFound();
    return share;
  }
}

const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, 'not_found', 'Not found');

export function stateOf(
  { revokedAt, expiresAt }: Pick<ShareLinkRow, 'revokedAt' | 'expiresAt'>,
  now: Date,
): ShareDto['state'] {
  if (revokedAt) return 'revoked';
  return expiresAt <= now ? 'expired' : 'live';
}
