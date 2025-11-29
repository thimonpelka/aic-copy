import { Routes } from '@angular/router';
import { ExercisesListComponent } from './components/exercises/exercises-list/exercises-list.component';
import {RegistrationComponent} from './components/authentication/registration/registration.component';
import {LoginComponent} from './components/authentication/login/login.component';
import {ExercisesSolutionComponent} from './components/exercises/exercises-solution/exercises-solution.component';
import {StatisticsComponent} from './components/statistics/statistics.component';
import {HomeComponent} from './components/home/home.component';

export const routes: Routes = [
  { path: 'exercises', component: ExercisesListComponent },
  {path: 'home', component: HomeComponent},
  // Add new paths here...
  { path: '', redirectTo: 'home', pathMatch: 'full'},
  { path: 'registration', component: RegistrationComponent },
  { path: 'login', component: LoginComponent},
  { path: 'exercises/solution', component: ExercisesSolutionComponent},
  { path: 'statistics', component: StatisticsComponent}
];
