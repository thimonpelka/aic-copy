import {ExerciseResponseDto} from './exerciseResponseDto';

export class StatisticsDto {
  userId: string;
  exercises: ExerciseResponseDto;
  correct: Map<string, number>;


  constructor(
    userId: string,
    exercises: ExerciseResponseDto,
    correct: Map<string, number>
  ) {
    this.userId = userId;
    this.exercises = exercises;
    this.correct = correct;
  }
}
