import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type Locale,
  measurementKinds,
  type VisitExport,
  type VisitQuestionInput,
  type VisitSummaryDto,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { addDays } from '../../common/dates';
import { ApiException } from '../../common/errors/api.exception';
import { found } from '../../common/errors/found';
import { dayOf } from '../conversations/day';
import { LabsService } from '../labs/labs.service';
import { MeasurementsService } from '../measurements/measurements.service';
import { DAY_MS } from '../measurements/summary';
import { ProfileService } from '../profile/profile.service';
import { SymptomsRepository } from '../symptoms/symptoms.repository';
import { visitPdf } from './visit-pdf';
import { visitSummary } from './visit-summary';
import { VISIT_TEXTS } from './visit-texts';
import { VisitRepository } from './visit.repository';

const PERIOD_DAYS = 30;
const MAX_QUESTIONS = 30;

@Injectable()
export class VisitService {
  constructor(
    private readonly repository: VisitRepository,
    private readonly profile: ProfileService,
    private readonly labs: LabsService,
    private readonly measurements: MeasurementsService,
    private readonly symptoms: SymptomsRepository,
    private readonly clock: Clock,
  ) {}

  async summary(userId: string, locale: Locale): Promise<VisitSummaryDto> {
    const now = this.clock.now();
    const today = dayOf(now);
    const from = new Date(now.getTime() - PERIOD_DAYS * DAY_MS);
    const [questions, profile, labs, symptoms, readings] = await Promise.all([
      this.repository.questions(userId),
      this.profile.get(userId),
      this.labs.analytes(userId),
      this.symptoms.list(userId, addDays(today, -PERIOD_DAYS)),
      Promise.all(
        measurementKinds.map(async (kind) => ({
          kind,
          ...(await this.measurements.series(userId, { kind, from, to: now })),
        })),
      ),
    ]);
    return visitSummary(
      {
        questions,
        profile,
        symptoms,
        analytes: labs.items,
        readings: readings.flatMap(({ kind, stats }) =>
          stats ? [{ kind, stats }] : [],
        ),
      },
      locale,
      today,
    );
  }

  async pdf(
    userId: string,
    { locale, parts }: VisitExport,
  ): Promise<Uint8Array> {
    const summary = await this.summary(userId, locale);
    return visitPdf(
      {
        ...summary,
        sections: summary.sections.filter(({ part }) => parts.includes(part)),
      },
      VISIT_TEXTS[locale].page,
    );
  }

  async addQuestion(userId: string, input: VisitQuestionInput): Promise<void> {
    if ((await this.repository.count(userId)) >= MAX_QUESTIONS) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        'conflict',
        'Too many questions',
      );
    }
    await this.repository.add(userId, input);
  }

  async deleteQuestion(userId: string, id: string): Promise<void> {
    found(await this.repository.delete(userId, id));
  }
}
