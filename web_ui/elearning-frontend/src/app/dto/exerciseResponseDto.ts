import { ExerciseDto } from "./exerciseDto";

export class ExerciseResponseDto {
  exercises: ExerciseDto[];

  constructor(
    exercises: ExerciseDto[],
  ) {
    this.exercises = exercises;
  }
}
