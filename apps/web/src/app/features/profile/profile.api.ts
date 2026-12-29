import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  AllergyInput,
  ConditionInput,
  MedicationInput,
  ProfileBasics,
  ProfileDto,
} from '@consilium/shared';
import { firstValueFrom } from 'rxjs';
import { API_BASE } from '../../core/api/api-error';

export type ProfileList = 'conditions' | 'allergies' | 'medications';

/** HTTP calls for the profile and its lists. */
@Injectable({ providedIn: 'root' })
export class ProfileApi {
  private readonly http = inject(HttpClient);

  get(): Promise<ProfileDto> {
    return firstValueFrom(this.http.get<ProfileDto>(`${API_BASE}/profile`));
  }

  save(basics: ProfileBasics): Promise<ProfileDto> {
    return firstValueFrom(
      this.http.put<ProfileDto>(`${API_BASE}/profile`, basics),
    );
  }

  dismissSuggestion(key: string): Promise<unknown> {
    return firstValueFrom(
      this.http.post(`${API_BASE}/profile/suggestions/dismiss`, { key }),
    );
  }

  /** Creates without an id, replaces with one. */
  saveCondition(id: string | null, input: ConditionInput): Promise<unknown> {
    return this.saveItem('conditions', id, input);
  }

  saveAllergy(id: string | null, input: AllergyInput): Promise<unknown> {
    return this.saveItem('allergies', id, input);
  }

  saveMedication(id: string | null, input: MedicationInput): Promise<unknown> {
    return this.saveItem('medications', id, input);
  }

  deleteItem(list: ProfileList, id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${API_BASE}/${list}/${id}`));
  }

  private saveItem(
    list: string,
    id: string | null,
    body: object,
  ): Promise<unknown> {
    const url = `${API_BASE}/${list}`;
    return firstValueFrom(
      id ? this.http.put(`${url}/${id}`, body) : this.http.post(url, body),
    );
  }
}
