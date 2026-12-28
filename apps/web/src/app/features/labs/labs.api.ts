import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { LabAnalytesDto, LabTrendDto } from '@consilium/shared';
import { firstValueFrom, type Observable } from 'rxjs';
import { API_BASE } from '../../core/api/api-error';

@Injectable({ providedIn: 'root' })
export class LabsApi {
  private readonly http = inject(HttpClient);

  analytes(): Promise<LabAnalytesDto> {
    return firstValueFrom(
      this.http.get<LabAnalytesDto>(`${API_BASE}/labs/analytes`),
    );
  }

  /** An observable, so picking another analyte cancels the request. */
  trend(analyte: string): Observable<LabTrendDto> {
    return this.http.get<LabTrendDto>(`${API_BASE}/labs/trend`, {
      params: { analyte },
    });
  }
}
