import {HttpClient, HttpHeaders} from '@angular/common/http';
import { Inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ExerciseResponseDto } from '../../dto/exerciseResponseDto';
import { AuthenticationService } from './authentication.service';

@Injectable({
  providedIn: 'root',
})
export class ExerciseService {
  constructor(
    @Inject('API_URL') private apiUrl: string,
    private httpClient: HttpClient,
    private authenticationService: AuthenticationService,
  ) { }

  public getExercises(): Observable<ExerciseResponseDto> {
    const token = this.authenticationService.getToken()
    const headers = new HttpHeaders({
      'Authorization': token ? token : "",
    });

    return this.httpClient.get<ExerciseResponseDto>(`${this.apiUrl}/exercises`, { headers });
  }

  public submitExercise(payload: {
    exerciseType: string;
    userId: string;
    exerciseId: string;
    userSolution: string;
  }): Observable<any> {
    const token = this.authenticationService.getToken()

    const headers = new HttpHeaders({
      'Authorization': token ? `Bearer ${token}` : "",
    });

    return this.httpClient.post(`${this.apiUrl}/submitExercise`, payload, { headers } );
  }
}
