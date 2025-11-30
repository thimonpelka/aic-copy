import {HttpClient, HttpHeaders} from '@angular/common/http';
import { Inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ExerciseResponseDto } from '../../dto/exerciseResponseDto';

@Injectable({
  providedIn: 'root',
})
export class ExerciseService {
  constructor(
    @Inject('API_URL') private apiUrl: string,
    private httpClient: HttpClient,
  ) { }

  public getExercises(): Observable<ExerciseResponseDto> {
    const token = localStorage.getItem("id_token");
    const headers = new HttpHeaders({
      'Authorization': token ? token : "",
    });
    console.log(token);

    return this.httpClient.get<ExerciseResponseDto>(`${this.apiUrl}/exercises`, { headers });
  }

  public submitExercise(payload: {
    exerciseType: string;
    userId: string;
    exerciseId: string;
    userSolution: string;
  }): Observable<any> {
    const token = localStorage.getItem("id_token");
    const headers = new HttpHeaders({
      'Authorization': token ? `Bearer ${token}` : "",
    });
    console.log(token);
    return this.httpClient.post(`${this.apiUrl}/submitExercise`, payload, { headers } );
  } 
}
