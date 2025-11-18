import { Routes } from '@angular/router';
import { ExercisesListComponent } from './components/exercises/exercises-list/exercises-list.component';
import {HomeComponent} from './components/home/home.component';

export const routes: Routes = [
  { path: 'exercises', component: ExercisesListComponent },
  {path: 'home', component: HomeComponent},
  // Add new paths here...
  { path: '', redirectTo: 'home', pathMatch: 'full'},
];
