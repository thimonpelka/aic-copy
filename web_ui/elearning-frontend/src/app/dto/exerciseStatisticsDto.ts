import {ExerciseResponseDto} from './exerciseResponseDto';
import {ExerciseDto} from './exerciseDto';

export interface ExerciseStatisticsDto {
  type: string;
  correct: number;
  incorrect: number;
  ratio: number;
  grade: number;
  exercises: ExerciseDto[];
}
