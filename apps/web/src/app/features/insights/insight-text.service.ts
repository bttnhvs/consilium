import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import type { LabChange, LabInsightDto } from '@consilium/shared';
import { TranslocoService } from '@jsverse/transloco';
import { LanguageService } from '../../core/i18n/language.service';
import { changeNote, news } from './insight-view';

/** Words an insight in the chosen language; the server stores numbers only. */
@Injectable({ providedIn: 'root' })
export class InsightText {
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);
  private readonly router = inject(Router);

  note(change: LabChange): string {
    const { key, params } = changeNote(change);
    return this.translate(key, params);
  }

  name({ name }: LabChange): string {
    return name[this.language.locale() === 'en' ? 'en' : 'hu'];
  }

  title(insight: LabInsightDto): string {
    const fresh = news(insight);
    const [first] = fresh;
    return first && fresh.length === 1
      ? this.translate('insights.title.one', {
          name: this.name(first),
          note: this.note(first),
        })
      : this.translate('insights.title.many', { count: fresh.length });
  }

  /** Fills the question in; the user sends it. */
  ask(insight: LabInsightDto): void {
    const names = news(insight)
      .map((change) => this.name(change))
      .join(', ');
    const draft = this.translate('insights.draft', { names });
    void this.router.navigate(['/consult'], { state: { draft } });
  }

  private translate(key: string, params: Record<string, unknown>): string {
    return this.transloco.translate<string>(key, params);
  }
}
