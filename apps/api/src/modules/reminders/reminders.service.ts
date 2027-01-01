import { Injectable } from '@nestjs/common';
import type {
  ReminderCreate,
  ReminderDto,
  ReminderInput,
  RemindersDto,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { addMonths, isoDate } from '../../common/dates';
import { found } from '../../common/errors/found';
import { DocumentsRepository } from '../documents/documents.repository';
import { ProfileRepository } from '../profile/profile.repository';
import { RemindersRepository } from './reminders.repository';
import { suggestReminders } from './suggest-reminders';

type Listed = Awaited<ReturnType<RemindersRepository['list']>>[number];

@Injectable()
export class RemindersService {
  constructor(
    private readonly repository: RemindersRepository,
    private readonly profile: ProfileRepository,
    private readonly documents: DocumentsRepository,
    private readonly clock: Clock,
  ) {}

  async list(userId: string): Promise<RemindersDto> {
    const [open, done, sources, profile] = await Promise.all([
      this.repository.list(userId, 'open'),
      this.repository.list(userId, 'done'),
      this.repository.followUps(userId),
      this.profile.find(userId),
    ]);
    return {
      open: open.map(toReminder),
      done: done.map(toReminder),
      suggestions: suggestReminders(
        sources,
        profile?.dismissedSuggestions ?? [],
        isoDate(this.clock.now()),
      ),
    };
  }

  async add(
    userId: string,
    { suggestionKey, ...input }: ReminderCreate,
  ): Promise<void> {
    await this.requireOwnSource(userId, input);
    await this.repository.add(userId, input);
    if (suggestionKey) await this.dismiss(userId, suggestionKey);
  }

  async update(
    userId: string,
    id: string,
    input: ReminderInput,
  ): Promise<void> {
    await this.requireOwnSource(userId, input);
    found(await this.repository.update(userId, id, input));
  }

  async delete(userId: string, id: string): Promise<void> {
    found(await this.repository.delete(userId, id));
  }

  /** The next occasion counts from the day it was done, not from the plan. */
  async complete(userId: string, id: string, doneOn: string): Promise<void> {
    const known = await this.repository.complete(userId, id, doneOn, (months) =>
      addMonths(doneOn, months),
    );
    found(known || undefined);
  }

  dismiss(userId: string, key: string): Promise<void> {
    return this.profile.dismiss(userId, key);
  }

  private async requireOwnSource(
    userId: string,
    { sourceDocumentId }: ReminderInput,
  ): Promise<void> {
    if (sourceDocumentId) {
      found(await this.documents.findById(userId, sourceDocumentId));
    }
  }
}

function toReminder({ reminder, sourceTitle }: Listed): ReminderDto {
  const { id, kind, title, note, dueOn, repeatMonths, doneOn } = reminder;
  const { sourceDocumentId } = reminder;
  return {
    id,
    kind,
    title,
    note,
    dueOn,
    repeatMonths,
    doneOn,
    sourceDocumentId,
    sourceTitle,
  };
}
