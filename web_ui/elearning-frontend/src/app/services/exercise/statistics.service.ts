import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { StatisticsDto } from '../../dto/statisticsDto';

@Injectable({
  providedIn: 'root',
})
export class StatisticsService {

  constructor(
    @Inject('API_URL') private apiUrl: string,
    private httpClient: HttpClient,
  ) { }

  public getStatistics(): Observable<StatisticsDto> {
    const token = localStorage.getItem("id_token");

    const headers = new HttpHeaders({
      'Authorization': token ? token : "",
    });

    console.log("Authorization token:", token);

    return this.httpClient.get<StatisticsDto>(
      `${this.apiUrl}/statistics`,
      { headers }
    );
  }
}

