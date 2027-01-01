import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { PgBoss } from 'pg-boss';
import { ApiException } from '../../common/errors/api.exception';
import { JOB_QUEUE, QUEUES } from '../../providers/queue/queue.module';
import {
  StorageProvider,
  userFilesPrefix,
} from '../../providers/storage/storage.provider';
import { PasswordService } from '../auth/password.service';
import { UsersRepository } from '../auth/users.repository';
import { AccountRepository, exportTables } from './account.repository';
import { fileName, type ZipEntry } from './zip';

/** Time for an upload that was running while the account was deleted. */
const PURGE_DELAY_SECONDS = 30;

@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    private readonly repository: AccountRepository,
    private readonly users: UsersRepository,
    private readonly passwords: PasswordService,
    private readonly storage: StorageProvider,
    @Inject(JOB_QUEUE) private readonly boss: PgBoss,
  ) {}

  /** One file in memory at a time. */
  async *export(userId: string): AsyncGenerator<ZipEntry> {
    for (const name of exportTables) {
      const rows = await this.repository.rows(userId, name);
      yield {
        name: `data/${name}.json`,
        content: Buffer.from(JSON.stringify(rows, null, 2)),
      };
    }
    const files = await this.repository.files(userId);
    for (const file of files.documents) {
      yield {
        name: entryName(
          'documents',
          file.title ?? file.originalName,
          file,
          'pdf',
        ),
        content: await this.storage.get(file.key),
      };
    }
    for (const file of files.photos) {
      yield {
        name: entryName('photos', file.title, file, 'jpg'),
        content: await this.storage.get(file.key),
      };
    }
  }

  /**
   * The rows go at once, with the sessions and shared links. The files
   * follow in a job that is queued first, so a failing storage is retried
   * and nothing stays behind.
   */
  async delete(userId: string, password: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!(await this.passwords.verify(user?.passwordHash, password))) {
      // Not 401: the session is fine, the page stays.
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        'invalid_password',
        'Wrong password',
      );
    }
    await this.boss.send(
      QUEUES.accountPurge.name,
      { userId },
      { startAfter: PURGE_DELAY_SECONDS },
    );
    await this.repository.delete(userId);
    this.logger.log({ userId }, 'Account deleted');
  }

  /** The job. Does nothing when the account is still there after all. */
  async purgeFiles(userId: string): Promise<void> {
    if (await this.users.findById(userId)) return;
    const files = await this.storage.deleteAll(userFilesPrefix(userId));
    this.logger.log({ userId, files }, 'Account files deleted');
  }
}

/** The id keeps two files with the same title apart. */
const entryName = (
  folder: string,
  title: string,
  { id, date }: { id: string; date: string | null },
  extension: string,
): string =>
  `${folder}/${[date, fileName(title), id.slice(0, 8)].filter(Boolean).join(' ')}.${extension}`;
