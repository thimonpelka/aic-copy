import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ExerciseService } from '../../../services/exercise/exercise.service';
import { ExerciseDto } from '../../../dto/exerciseDto';

@Component({
  selector: 'app-solve-exercises',
  standalone: true,
  imports: [ CommonModule, RouterModule, FormsModule ],
  templateUrl: './exercises-solution.component.html',
  styleUrl: './exercises-solution.component.css'
})
export class ExercisesSolutionComponent {
  exercises: ExerciseDto[] = [];

  unsolvedAddition: ExerciseDto[] = [];
  unsolvedMultiplication: ExerciseDto[] = [];
  unsolvedDerivative: ExerciseDto[] = [];

  answerAddition: string = "";
  answerMultiplication: string = "";
  answerDerivative: string = "";

  constructor(
    private exerciseService: ExerciseService,
  ) {}

  ngOnInit() {
    this.exerciseService.getExercises().subscribe({
      next: (exerciseResponse) => {
        this.exercises = exerciseResponse.exercises;

        const unsolved = this.exercises.filter(e => !e.solved);

        this.unsolvedAddition = unsolved.filter(e => e.type === "addition");
        this.unsolvedMultiplication = unsolved.filter(e => e.type === "multiplication");
        this.unsolvedDerivative = unsolved.filter(e => e.type === "derivative");
      },
      error: (err) => {
        console.error("Error loading exercises", err)
      }
    })
  }

  submitSolution(type: string) {
    let answer: string;

    switch (type) {
      case "addition":
        answer = this.answerAddition;
        break;
      case "multiplication":
        answer = this.answerMultiplication;
        break;
      case "derivative":
        answer = this.answerDerivative;
        break;
      default:
        return;
    }

    // ToDo: add call to exercise service which andles submission! / SubmissionDTO

  }
}
