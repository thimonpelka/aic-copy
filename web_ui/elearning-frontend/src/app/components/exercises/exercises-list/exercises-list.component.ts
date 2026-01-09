import { Component } from '@angular/core';
import { ExerciseDto } from '../../../dto/exerciseDto';
import { ExerciseService } from '../../../services/exercise/exercise.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-exercises-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './exercises-list.component.html',
  styleUrl: './exercises-list.component.css'
})
export class ExercisesListComponent {
  exercises: ExerciseDto[] = [];
  loaded: boolean = false;
  errorMessage: string = "";

  constructor(
    private exerciseService: ExerciseService,
  ) {}

  ngOnInit() {
    this.loadExercises();
  }

  loadExercises() {
    this.exerciseService.getExercises().subscribe({
      next: (exerciseResponse) => {
        this.exercises = exerciseResponse.exercises;
        this.loaded = true;
      },
      error: (err) => {
        this.errorMessage = "Could not load Exercises. Are you logged in?"
        console.error('Error loading exercises', err);
      }
    })
  }
}
