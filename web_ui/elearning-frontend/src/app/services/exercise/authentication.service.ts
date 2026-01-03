import { Inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { RegistrationResponseDto } from '../../dto/registrationResponseDto';
import { RegistrationDto } from '../../dto/registrationDto';
import { LoginDto } from '../../dto/loginDto';
import { LoginResponseDto } from '../../dto/loginResponseDto';

@Injectable({
  providedIn: 'root',
})
export class AuthenticationService {
  constructor(
    @Inject('API_URL') private apiUrl: string,
    private httpClient: HttpClient,
  ) { }

  public register(
    registrationDto: RegistrationDto,
  ): Observable<RegistrationResponseDto> {
    return this.httpClient.post<RegistrationResponseDto>(
      `${this.apiUrl}/auth/signup`,
      registrationDto,
    );
  }

  public login(loginDto: LoginDto): Observable<LoginResponseDto> {
    return this.httpClient.post<LoginResponseDto>(
      `${this.apiUrl}/auth/login`,
      loginDto,
    );
  }

  public getImageUploadURL(name: string): Observable<string> {
    const key = name + '/profile.png';
    const body = {
      key: key,
      contentType: 'image/png',
    };
    return this.httpClient
      .post<{ url: string }>(`${this.apiUrl}/image`, body)
      .pipe(map((res) => res.url));
  }

  public uploadImage(url: string, file: File): Observable<void> {
    return this.httpClient.put<void>(url, file, {
      headers: { 'Content-Type': file.type },
      responseType: 'text' as 'json',
    });
  }

  public getImageDownloadURL(name: string): Observable<string> {
    const key = name + '/profile.png';
    return this.httpClient
      .get<{ url: string }>(`${this.apiUrl}/image`, {
        params: { key },
      })
      .pipe(map((res) => res.url));
  }

  public logout(): void {
    localStorage.removeItem('id_token');
    localStorage.removeItem('username');
  }

  public isLoggedIn(): boolean {
    const token = localStorage.getItem('id_token');
    const exp = localStorage.getItem('token_exp');

    if (!token || !exp) {
      return false;
    }

    const now = Math.floor(Date.now() / 1000);

    if (now >= Number(exp)) {
      this.logout();
      return false;
    }

    return true;
  }

  public getUsername(): string {
    return localStorage.getItem('username') || '';
  }

  public getToken(): string {
    return localStorage.getItem('id_token') || '';
  }

  public storeCredentials(username: string, token: string, expires_in: number) {
    const expiresAt = Date.now() + expires_in * 1000;
    localStorage.setItem('token_exp', expiresAt.toString());

    localStorage.setItem('username', username);
    localStorage.setItem('id_token', token);
  }
}
