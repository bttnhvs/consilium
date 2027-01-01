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
import { RouterLink } from '@angular/router';
import { Router } from '@angular/router';
import { MatDialog, type MatDialogConfig } from '@angular/material/dialog';
import type {
  AllergyDto,
  ConditionDto,
  MedicationDto,
  MedicationSuggestionDto,
  ProfileBasics,
  ProfileSuggestionDto,
} from '@consilium/shared';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  LucideFileText,
  LucidePencil,
  LucidePlus,
  LucideShieldCheck,
  LucideX,
} from '@lucide/angular';
import { localToday } from '../../core/dates';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { drawerLayout } from '../../shared/ui/drawer/drawer-layout';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { SourceLinkComponent } from '../../shared/ui/source-link/source-link.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { BasicsFormComponent } from './basics-form.component';
import {
  MedicationDrawerComponent,
  type MedicationDrawerData,
} from './medication-drawer.component';
import { MedicationsComponent } from './medications.component';
import type { ProfileList } from './profile.api';
import {
  ProfileItemDrawerComponent,
  type ProfileItemData,
} from './profile-item-drawer.component';
import { ProfileStore } from './profile.store';
import { ageOn } from './profile-rules';

/** docs/ux/05-screens.md, screen 10. */
@Component({
  selector: 'hh-profile-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    BasicsFormComponent,
    MedicationsComponent,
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
  styleUrls: ['./profile.page.css', '../../shared/ui/forms/suggest.css'],
})
export class ProfilePage implements OnInit {
  protected readonly store = inject(ProfileStore);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly container = inject(ViewContainerRef);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);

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

  protected accept(suggestion: ProfileSuggestionDto): void {
    if (suggestion.kind === 'medication') {
      this.openMedication(null, suggestion);
      return;
    }
    void this.store.change(
      (api) =>
        api.saveCondition(null, {
          name: suggestion.name,
          status: 'active',
          sinceYear: null,
          icd10Code: suggestion.icd10Code,
          sourceDocumentId: suggestion.documentId,
        }),
      'profile.suggestion.condition.accepted',
    );
  }

  protected refuse({ key }: ProfileSuggestionDto): void {
    void this.store.change(
      (api) => api.dismissSuggestion(key),
      'profile.suggestion.refused',
    );
  }

  protected openMedication(
    item: MedicationDto | null,
    suggestion: MedicationSuggestionDto | null = null,
  ): void {
    this.dialog.open<MedicationDrawerComponent, MedicationDrawerData>(
      MedicationDrawerComponent,
      this.drawer({ item, suggestion }),
    );
  }

  /** Fills the question in; the user sends it. */
  protected askPharmacist(): void {
    const draft: string = this.transloco.translate('profile.medications.draft');
    void this.router.navigate(['/consult'], {
      state: { draft, specialist: 'pharmacist' },
    });
  }

  protected openCondition(item: ConditionDto | null): void {
    this.open({ kind: 'condition', item });
  }

  protected openAllergy(item: AllergyDto | null): void {
    this.open({ kind: 'allergy', item });
  }

  protected async remove(
    list: ProfileList,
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

  private open(data: ProfileItemData): void {
    this.dialog.open<ProfileItemDrawerComponent, ProfileItemData>(
      ProfileItemDrawerComponent,
      this.drawer(data),
    );
  }

  /** A drawer on the right on desktop, a bottom sheet on phones. */
  private drawer<T>(data: T): MatDialogConfig<T> {
    return {
      data,
      ariaLabelledBy: 'drawer-title',
      restoreFocus: true,
      // The drawer uses this page's store.
      viewContainerRef: this.container,
      injector: this.injector,
      ...drawerLayout(this.window),
    };
  }
}
