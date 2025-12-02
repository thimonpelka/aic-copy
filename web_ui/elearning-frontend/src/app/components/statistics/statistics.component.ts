import {Component, OnInit} from '@angular/core';
import {ExerciseDto} from '../../dto/exerciseDto';
import {StatisticsDto} from '../../dto/statisticsDto';
import {StatisticsService} from '../../services/exercise/statistics.service';
import {DecimalPipe, NgForOf, NgIf, TitleCasePipe} from '@angular/common';
import {ExerciseStatisticsDto} from '../../dto/exerciseStatisticsDto';
interface AggregatedStats {
  type: string;
  total: number;
  solved: number;
  avgCorrect: number;
}
@Component({
  selector: 'app-statistics',
  standalone: true,
  imports: [
    TitleCasePipe,
    NgForOf,
    NgIf,
    DecimalPipe
  ],
  templateUrl: './statistics.component.html',
  styleUrl: './statistics.component.css'
})
export class StatisticsComponent implements OnInit {

  stats: ExerciseStatisticsDto[] = [];

  constructor(private statsService: StatisticsService) {}

  ngOnInit(): void {
    this.loadStats();
  }

  loadStats() {
    this.statsService.getStatistics().subscribe({
      next: (statisticsDto: StatisticsDto) => {
        this.stats = statisticsDto.statistics;
      },
      error: err => console.error("Stats fetch failed:", err)
    });
  }

  private aggregate(exercises: ExerciseDto[]): AggregatedStats[] {
    const map = new Map<string, AggregatedStats>();

    exercises.forEach(ex => {
      if (!map.has(ex.type)) {
        map.set(ex.type, {
          type: ex.type,
          total: 0,
          solved: 0,
          avgCorrect: 0
        });
      }

      const entry = map.get(ex.type)!;

      entry.total++;

      if (ex.solved) {
        entry.solved++;
      }
    });

    // Compute averages
    map.forEach((value) => {
      value.avgCorrect = value.total > 0
        ? Math.round((value.solved / value.total) * 100)
        : 0;
    });

    return Array.from(map.values());
  }
}
