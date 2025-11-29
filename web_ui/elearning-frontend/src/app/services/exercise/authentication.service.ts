import {Inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {RegistrationResponseDto} from '../../dto/registrationResponseDto';
import {RegistrationDto} from '../../dto/registrationDto';
import {LoginDto} from '../../dto/loginDto';
import {LoginResponseDto} from '../../dto/loginResponseDto';

@Injectable({
  providedIn: 'root',
})
export class AuthenticationService {
  constructor(
    @Inject('API_URL') private apiUrl: string,
    private httpClient: HttpClient,
  ) { }

  public register(registrationDto: RegistrationDto): Observable<RegistrationResponseDto>{
    return this.httpClient.post<RegistrationResponseDto>(`${this.apiUrl}/auth/signup`, registrationDto);
  }

  public login(loginDto: LoginDto): Observable<LoginResponseDto>{
    return this.httpClient.post<LoginResponseDto>(`${this.apiUrl}/auth/login`, loginDto);
  }
}
