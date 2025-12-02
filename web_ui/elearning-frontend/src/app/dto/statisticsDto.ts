import {ExerciseResponseDto} from './exerciseResponseDto';

export class StatisticsDto {
  userId: string;
  exercises: ExerciseResponseDto;
  actualSolution: Map<string, string>;


  constructor(
    userId: string,
    exercises: ExerciseResponseDto,
    actualSolution: Map<string, string> // <taskId,solution>
  ) {
    this.userId = userId;
    this.exercises = exercises;
    this.actualSolution = actualSolution;
  }
}
