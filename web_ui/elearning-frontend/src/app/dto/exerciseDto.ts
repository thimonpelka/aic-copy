export class ExerciseDto {
  userId: string;
  exerciseId: string;
  type: string;
  task: string;
  solution_submitted: boolean;
  user_solution: string;
  solved: boolean;

  constructor(
    userId: string,
    exerciseId: string,
    type: string,
    task: string,
    solution_submitted: boolean,
    user_solution: string,
    solved: boolean,
  ) {
    this.userId = userId;
    this.exerciseId = exerciseId;
    this.type = type;
    this.task = task;
    this.solution_submitted = solution_submitted;
    this.user_solution = user_solution;
    this.solved = solved;
  }
}
