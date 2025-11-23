import { Routes } from '@angular/router';
import { ExercisesListComponent } from './components/exercises-list/exercises-list.component';
import { OverviewComponent } from './components/overview/overview.component';
import { StatsPageComponent } from './components/stats-page/stats-page.component';
import { SolveExercisesComponent } from './components/solve-exercises/solve-exercises.component';

export const routes: Routes = [
  { path: 'exercises', component: ExercisesListComponent },
  { path: 'overview', component: OverviewComponent },
  { path: 'showStats', component: StatsPageComponent},
  { path: 'solveExercises', component: SolveExercisesComponent},
  // Add new paths here...
  { path: '', redirectTo: 'overview', pathMatch: 'full'},
];
