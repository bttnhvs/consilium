import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE } from './api-error';

/** JSON calls of the API as promises; paths start after /api/v1. */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);

  get<T>(path: string): Promise<T> {
    return firstValueFrom(this.http.get<T>(API_BASE + path));
  }

  post<T = void>(path: string, body: object): Promise<T> {
    return firstValueFrom(this.http.post<T>(API_BASE + path, body));
  }

  /** A file made on request. */
  postForFile(path: string, body: object): Promise<Blob> {
    return firstValueFrom(
      this.http.post(API_BASE + path, body, { responseType: 'blob' }),
    );
  }

  put<T = void>(path: string, body: object): Promise<T> {
    return firstValueFrom(this.http.put<T>(API_BASE + path, body));
  }

  delete(path: string, body?: object): Promise<unknown> {
    return firstValueFrom(this.http.delete(API_BASE + path, { body }));
  }
}
