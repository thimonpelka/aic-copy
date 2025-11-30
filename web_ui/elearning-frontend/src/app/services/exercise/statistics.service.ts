import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { StatisticsDto } from '../../dto/statisticsDto';

@Injectable({
  providedIn: 'root'
})
export class StatisticsService {

  private apiUrl = 'http://localhost:3000/statistics';

  constructor(private http: HttpClient) {}

  getStatistics(): Observable<StatisticsDto> {
    return this.http.get<StatisticsDto>(this.apiUrl);
  }
}
