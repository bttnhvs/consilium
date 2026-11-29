import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import type { DocumentStatusEvent } from '@consilium/shared';
import { sql } from 'drizzle-orm';
import { Client } from 'pg';
import { filter, map, type Observable, Subject } from 'rxjs';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { DB, type Database } from '../../db/database.module';
import type { DocumentRow } from '../../db/schema';

const CHANNEL = 'document_status';

interface Envelope extends DocumentStatusEvent {
  userId: string;
}

export function toStatusEvent(row: DocumentRow): DocumentStatusEvent {
  return {
    documentId: row.id,
    status: row.status,
    processingStep: row.processingStep,
    processedPages: row.processedPages,
    pageCount: row.pageCount,
    failureCode: row.failureCode,
  };
}

/**
 * Processing status from the worker to the browser. The worker may run in
 * another process, so events travel through Postgres NOTIFY; the API keeps
 * one LISTEN connection and fans events out to each user's SSE stream.
 * Payloads hold ids and status only, never document content.
 */
@Injectable()
export class DocumentEvents implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(DocumentEvents.name);
  private readonly events = new Subject<Envelope>();
  private listener: Client | null = null;

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async onModuleInit(): Promise<void> {
    const client = new Client({ connectionString: this.config.DATABASE_URL });
    client.on('notification', (message) => {
      if (message.channel !== CHANNEL || !message.payload) {
        return;
      }
      try {
        this.events.next(JSON.parse(message.payload) as Envelope);
      } catch {
        this.logger.warn('Malformed status notification');
      }
    });
    client.on('error', () => this.logger.error('Status listener lost'));
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);
    this.listener = client;
  }

  async onApplicationShutdown(): Promise<void> {
    this.events.complete();
    await this.listener?.end();
  }

  async publish(userId: string, row: DocumentRow): Promise<void> {
    const envelope: Envelope = { userId, ...toStatusEvent(row) };
    await this.db.execute(
      sql`select pg_notify(${CHANNEL}, ${JSON.stringify(envelope)})`,
    );
  }

  /** Only this user's events. */
  forUser(userId: string): Observable<DocumentStatusEvent> {
    return this.events.pipe(
      filter((event) => event.userId === userId),
      map((event) => ({
        documentId: event.documentId,
        status: event.status,
        processingStep: event.processingStep,
        processedPages: event.processedPages,
        pageCount: event.pageCount,
        failureCode: event.failureCode,
      })),
    );
  }
}
