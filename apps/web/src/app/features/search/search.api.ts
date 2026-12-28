import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { SearchQuery, SearchResultDto } from '@consilium/shared';
import type { Observable } from 'rxjs';
import { API_BASE } from '../../core/api/api-error';

@Injectable({ providedIn: 'root' })
export class SearchApi {
  private readonly http = inject(HttpClient);

  /** An observable, so a newer search cancels the request. */
  search(query: SearchQuery): Observable<SearchResultDto> {
    return this.http.get<SearchResultDto>(`${API_BASE}/search`, {
      params: { ...query },
    });
  }
}
