import { Component } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  standalone: true,
  styleUrls: ['./home.component.css']
})
export class HomeComponent {

  constructor(private router: Router) {}

  goToExercises() {
    this.router.navigate(['/exercises']);
  }

  goToStatistics() {
    this.router.navigate(['/statistics']);
  }

  goToSolveExercises() {
    this.router.navigate(['/exercises/solution']);
  }
}
