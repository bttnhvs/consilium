import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  BatchReading,
  BatchResultDto,
  DevicesDto,
  ImportOptions,
  ImportPreviewDto,
  ImportResultDto,
  MeasurementsDto,
  MeasurementSeriesDto,
  MeasurementSeriesQuery,
  MeasurementsOverviewDto,
  MeasurementsQuery,
  ReadingInput,
} from '@consilium/shared';
import { firstValueFrom, type Observable } from 'rxjs';
import { API_BASE } from '../../core/api/api-error';

const URL = `${API_BASE}/measurements`;

@Injectable({ providedIn: 'root' })
export class MeasurementsApi {
  private readonly http = inject(HttpClient);

  /** An observable, so another choice cancels the request. */
  list({ kind, days }: MeasurementsQuery): Observable<MeasurementsDto> {
    return this.http.get<MeasurementsDto>(URL, { params: { kind, days } });
  }

  /** The readings an answer was based on. */
  series(query: MeasurementSeriesQuery): Promise<MeasurementSeriesDto> {
    return firstValueFrom(
      this.http.get<MeasurementSeriesDto>(`${URL}/series`, {
        params: { ...query },
      }),
    );
  }

  overview(): Promise<MeasurementsOverviewDto> {
    return firstValueFrom(
      this.http.get<MeasurementsOverviewDto>(`${URL}/overview`),
    );
  }

  add(reading: ReadingInput): Promise<unknown> {
    return firstValueFrom(this.http.post(URL, reading));
  }

  remove(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${URL}/${id}`));
  }

  /** `connect`: the user just connected the phone, not a later sync. */
  sync(readings: BatchReading[], connect = false): Promise<BatchResultDto> {
    return firstValueFrom(
      this.http.post<BatchResultDto>(`${URL}/batch`, { readings, connect }),
    );
  }

  previewImport(file: File, options: ImportOptions): Promise<ImportPreviewDto> {
    return firstValueFrom(
      this.http.post<ImportPreviewDto>(
        `${URL}/import/preview`,
        importForm(file, options),
      ),
    );
  }

  import(file: File, options: ImportOptions): Promise<ImportResultDto> {
    return firstValueFrom(
      this.http.post<ImportResultDto>(
        `${URL}/import`,
        importForm(file, options),
      ),
    );
  }

  removeImport(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${URL}/imports/${id}`));
  }

  devices(): Promise<DevicesDto> {
    return firstValueFrom(this.http.get<DevicesDto>(`${API_BASE}/devices`));
  }

  removeDevice(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${API_BASE}/devices/${id}`));
  }
}

function importForm(file: File, options: ImportOptions): FormData {
  const form = new FormData();
  form.append('file', file);
  form.append('options', JSON.stringify(options));
  return form;
}
