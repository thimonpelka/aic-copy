export class SolutionDto {
  taskId:string;
  solution:string;

  constructor(
    taskId: string,
    solution:string,

  ) {
    this.taskId = taskId;
    this.solution=solution;
  }
}
