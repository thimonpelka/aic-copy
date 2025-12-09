import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { StatisticsDto } from '../../dto/statisticsDto';
import { AuthenticationService } from './authentication.service';

@Injectable({
  providedIn: 'root',
})
export class StatisticsService {
  constructor(
    @Inject('API_URL') private apiUrl: string,
    private httpClient: HttpClient,
    private authenticationService: AuthenticationService,
  ) { }

  public getStatistics(): Observable<StatisticsDto> {
    const token = this.authenticationService.getToken();

    const headers = new HttpHeaders({
      Authorization: token ? token : '',
    });

    return this.httpClient.get<StatisticsDto>(`${this.apiUrl}/statistics`, {
      headers,
    });
  }
}
