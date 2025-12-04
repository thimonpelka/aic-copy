import { Component } from '@angular/core';
import { AuthenticationService } from '../../../services/exercise/authentication.service';
import { LoginDto } from '../../../dto/loginDto';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AppComponent } from '../../../app.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  constructor(
    private authenticationService: AuthenticationService,
    private router: Router,
    private route: ActivatedRoute,
    private app: AppComponent,
  ) { }

  email = '';
  password = '';
  showPassword = false;
  returnUrl = '';

  ngOnInit() {
    // Get return url from route parameters or default to '/home'
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/';

    if (this.authenticationService.isLoggedIn()) {
      this.router.navigate([this.returnUrl]);
    }
  }

  login() {
    const loginDto = new LoginDto(this.email, this.password);

    this.app.refreshNavbar();

    this.authenticationService.login(loginDto).subscribe({
      next: (response) => {
        this.authenticationService.storeCredentials(response.username, response.id_token);

        this.app.refreshNavbar();

        // Re-route to returnUrl
        this.router.navigate([this.returnUrl]);
      },
      error: (err) => {
        console.error('Error status:', err.status);
        console.error('Error body:', err.error);
      },
    });
  }

  goToRegistration() {
    this.router.navigate(['/registration']);
  }
}
