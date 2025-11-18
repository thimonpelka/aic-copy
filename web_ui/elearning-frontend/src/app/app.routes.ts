import { Routes } from '@angular/router';
import { ExercisesListComponent } from './components/exercises/exercises-list/exercises-list.component';

export const routes: Routes = [
  { path: 'exercises', component: ExercisesListComponent },
  // Add new paths here...
  { path: '', redirectTo: 'exercises', pathMatch: 'full'},
];
