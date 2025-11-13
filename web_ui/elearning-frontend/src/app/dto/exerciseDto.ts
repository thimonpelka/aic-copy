export class ExerciseDto {
  userId: string;
  type: string;
  task: string;
  solution_submitted: boolean;
  solved: boolean;

  constructor(
    userId: string,
    type: string,
    task: string,
    solution_submitted: boolean,
    solved: boolean,
  ) {
    this.userId = userId;
    this.type = type;
    this.task = task;
    this.solution_submitted = solution_submitted;
    this.solved = solved;
  }
}
