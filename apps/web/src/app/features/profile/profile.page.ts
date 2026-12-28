import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  type OnInit,
  signal,
  ViewContainerRef,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import type {
  AllergyDto,
  ConditionDto,
  ConditionSuggestionDto,
  ProfileBasics,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideFileText,
  LucidePencil,
  LucidePlus,
  LucideShieldCheck,
  LucideX,
} from '@lucide/angular';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { SourceLinkComponent } from '../../shared/ui/source-link/source-link.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { BasicsFormComponent } from './basics-form.component';
import {
  ProfileItemDrawerComponent,
  type ProfileItemData,
} from './profile-item-drawer.component';
import { ProfileStore } from './profile.store';
import { ageOn, localToday } from './profile-rules';

/** Same width where the shell shows its sidebar (--hh-bp-desktop). */
const DESKTOP = '(min-width: 900px)';

/** docs/ux/05-screens.md, screen 10. */
@Component({
  selector: 'hh-profile-page',
  imports: [
    TranslocoPipe,
    HuDatePipe,
    BasicsFormComponent,
    SourceLinkComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideFileText,
    LucidePencil,
    LucidePlus,
    LucideShieldCheck,
    LucideX,
  ],
  providers: [ProfileStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile.page.html',
  styleUrl: './profile.page.css',
})
export class ProfilePage implements OnInit {
  protected readonly store = inject(ProfileStore);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly container = inject(ViewContainerRef);
  private readonly injector = inject(Injector);

  protected readonly editing = signal(false);
  protected readonly skeleton = [{ height: 240 }, { height: 140 }];
  protected readonly age = computed(() => {
    const birthDate = this.store.profile()?.birthDate;
    return birthDate ? ageOn(birthDate, localToday()) : null;
  });

  ngOnInit(): void {
    void this.store.load();
  }

  protected async saveBasics(basics: ProfileBasics): Promise<void> {
    if (await this.store.change((api) => api.save(basics), 'profile.saved')) {
      this.editing.set(false);
    }
  }

  protected accept(suggestion: ConditionSuggestionDto): void {
    void this.store.change(
      (api) =>
        api.saveCondition(null, {
          name: suggestion.name,
          status: 'active',
          sinceYear: null,
          icd10Code: suggestion.icd10Code,
          sourceDocumentId: suggestion.documentId,
        }),
      'profile.suggestion.accepted',
    );
  }

  protected refuse({ key }: ConditionSuggestionDto): void {
    void this.store.change(
      (api) => api.dismissSuggestion(key),
      'profile.suggestion.refused',
    );
  }

  protected openCondition(item: ConditionDto | null): void {
    this.open({ kind: 'condition', item });
  }

  protected openAllergy(item: AllergyDto | null): void {
    this.open({ kind: 'allergy', item });
  }

  protected async remove(
    list: 'conditions' | 'allergies',
    id: string,
    name: string,
  ): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'profile.delete.title',
      text: `profile.${list}.deleteText`,
      confirm: 'profile.delete.confirm',
      params: { name },
    });
    if (confirmed) {
      await this.store.change(
        (api) => api.deleteItem(list, id),
        'profile.saved',
      );
    }
  }

  /** A drawer on the right on desktop, a bottom sheet on phones. */
  private open(data: ProfileItemData): void {
    const desktop = this.window?.matchMedia(DESKTOP).matches ?? true;
    this.dialog.open<ProfileItemDrawerComponent, ProfileItemData>(
      ProfileItemDrawerComponent,
      {
        data,
        ariaLabelledBy: 'drawer-title',
        restoreFocus: true,
        // The drawer uses this page's store.
        viewContainerRef: this.container,
        injector: this.injector,
        maxWidth: '100vw',
        ...(desktop
          ? {
              position: { right: '0', top: '0' },
              width: '520px',
              height: '100%',
              maxHeight: '100%',
              panelClass: 'hh-drawer',
            }
          : {
              position: { bottom: '0' },
              width: '100%',
              maxHeight: '88dvh',
              panelClass: ['hh-drawer', 'hh-drawer-bottom'],
            }),
      },
    );
  }
}
