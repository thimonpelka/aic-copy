import { Routes } from '@angular/router';
import { ExercisesListComponent } from './components/exercises/exercises-list/exercises-list.component';
import { RegistrationComponent } from './components/authentication/registration/registration.component';
import { LoginComponent } from './components/authentication/login/login.component';
import { ExercisesSolutionComponent } from './components/exercises/exercises-solution/exercises-solution.component';
import { StatisticsComponent } from './components/statistics/statistics.component';
import { HomeComponent } from './components/home/home.component';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  // Public routes
  { path: 'login', component: LoginComponent },
  { path: 'registration', component: RegistrationComponent },

  // Protected routes - require authentication
  {
    path: 'home',
    component: HomeComponent,
    canActivate: [authGuard]
  },
  {
    path: 'exercises',
    component: ExercisesListComponent,
    canActivate: [authGuard]
  },
  {
    path: 'exercises/solution',
    component: ExercisesSolutionComponent,
    canActivate: [authGuard]
  },
  {
    path: 'statistics',
    component: StatisticsComponent,
    canActivate: [authGuard]
  },

  // Default redirect
  { path: '', redirectTo: 'home', pathMatch: 'full' },

  // Wildcard route for 404
  { path: '**', redirectTo: 'home' }
];
