import { HttpClient } from '@angular/common/http';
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
    return this.httpClient.get<ExerciseResponseDto>(`${this.apiUrl}/exercises`);
  }
}
