import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { InsightPatch, InsightsDto } from '@consilium/shared';
import { firstValueFrom } from 'rxjs';
import { API_BASE } from '../../core/api/api-error';

@Injectable({ providedIn: 'root' })
export class InsightsApi {
  private readonly http = inject(HttpClient);

  list(): Promise<InsightsDto> {
    return firstValueFrom(this.http.get<InsightsDto>(`${API_BASE}/insights`));
  }

  setStatus(id: string, status: InsightPatch['status']): Promise<unknown> {
    return firstValueFrom(
      this.http.patch(`${API_BASE}/insights/${id}`, { status }),
    );
  }
}
