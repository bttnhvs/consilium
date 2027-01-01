import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  type OnInit,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bloodTypes, type ProfileBasics, sexes } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { SaveDirective } from '../../core/demo/save.directive';
import { LucideCircleExclamationPoint } from '@lucide/angular';
import { localToday } from '../../core/dates';
import { parseWhole } from './profile-rules';

/** Birth date, sex, height and blood type; shared by /profile and /welcome. */
@Component({
  selector: 'hh-basics-form',
  imports: [
    SaveDirective,
    FormsModule,
    TranslocoPipe,
    LucideCircleExclamationPoint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './basics-form.component.html',
  styleUrl: '../../shared/ui/forms/form.css',
})
export class BasicsFormComponent implements OnInit {
  readonly value = input.required<ProfileBasics>();
  readonly showBloodType = input(true);
  readonly pending = input(false);
  /** i18n keys. */
  readonly submitKey = input('profile.save');
  readonly cancelKey = input('profile.cancel');
  readonly submitted = output<ProfileBasics>();
  readonly cancelled = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly sexOptions = [...sexes, null];
  protected readonly bloodTypes = bloodTypes;
  protected readonly today = localToday();
  protected readonly dateError = signal(false);
  protected readonly heightError = signal(false);

  protected birthDate = '';
  protected sex: ProfileBasics['sex'] = null;
  protected height = '';
  protected bloodType: ProfileBasics['bloodType'] = null;

  ngOnInit(): void {
    const { birthDate, sex, heightCm, bloodType } = this.value();
    this.birthDate = birthDate ?? '';
    this.sex = sex;
    this.height = heightCm === null ? '' : String(heightCm);
    this.bloodType = bloodType;
  }

  protected submit(dateInput: HTMLInputElement): void {
    const height = parseWhole(this.height, 30, 250);
    // badInput: a half-typed date reads as empty, but is not empty.
    this.dateError.set(
      dateInput.validity.badInput ||
        (this.birthDate !== '' &&
          (this.birthDate < '1900-01-01' || this.birthDate > this.today)),
    );
    this.heightError.set(height === 'invalid');
    if (this.dateError() || height === 'invalid') {
      this.focusField(this.dateError() ? 'basics-birth' : 'basics-height');
      return;
    }
    if (this.pending()) return;
    this.submitted.emit({
      birthDate: this.birthDate || null,
      sex: this.sex,
      heightCm: height,
      bloodType: this.bloodType,
    });
  }

  private focusField(id: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus();
  }
}
