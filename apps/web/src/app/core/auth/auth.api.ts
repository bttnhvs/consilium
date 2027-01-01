import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  AiConsentDto,
  AuthOptionsDto,
  Locale,
  LoginDto,
  RegisterDto,
  UserDto,
} from '@consilium/shared';
import { firstValueFrom } from 'rxjs';
import { API_BASE } from '../api/api-error';

/** HTTP calls for /auth. The session itself is an httpOnly cookie. */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  me(): Promise<UserDto> {
    return firstValueFrom(this.http.get<UserDto>(`${API_BASE}/auth/me`));
  }

  login(dto: LoginDto): Promise<UserDto> {
    return firstValueFrom(
      this.http.post<UserDto>(`${API_BASE}/auth/login`, dto),
    );
  }

  register(dto: RegisterDto): Promise<UserDto> {
    return firstValueFrom(
      this.http.post<UserDto>(`${API_BASE}/auth/register`, dto),
    );
  }

  options(): Promise<AuthOptionsDto> {
    return firstValueFrom(
      this.http.get<AuthOptionsDto>(`${API_BASE}/auth/options`),
    );
  }

  enterDemo(locale: Locale): Promise<UserDto> {
    return firstValueFrom(
      this.http.post<UserDto>(`${API_BASE}/auth/demo`, { locale }),
    );
  }

  setAiConsent(consent: AiConsentDto): Promise<UserDto> {
    return firstValueFrom(
      this.http.put<UserDto>(`${API_BASE}/auth/ai-consent`, consent),
    );
  }

  setLocale(locale: Locale): Promise<UserDto> {
    return firstValueFrom(
      this.http.put<UserDto>(`${API_BASE}/auth/locale`, { locale }),
    );
  }

  logout(): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(`${API_BASE}/auth/logout`, null),
    );
  }
}
