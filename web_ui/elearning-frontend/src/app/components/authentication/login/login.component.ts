import { Component } from '@angular/core';
import { AuthenticationService } from '../../../services/exercise/authentication.service';
import { LoginDto } from '../../../dto/loginDto';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AppComponent } from '../../../app.component';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CommonModule],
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

  isLoading = false;

  ngOnInit() {
    // Get return url from route parameters or default to '/home'
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/';

    if (this.authenticationService.isLoggedIn()) {
      this.router.navigate([this.returnUrl]);
    }

    console.log(this.isLoading);
  }

  login() {
    if (!this.email || !this.password) return;
    this.isLoading = true;

    const loginDto = new LoginDto(this.email, this.password);

    this.app.refreshNavbar();

    this.authenticationService.login(loginDto).subscribe({
      next: (response) => {
        console.log(response);
        this.authenticationService.storeCredentials(
          response.username,
          response.id_token,
          response.expires_in
        );

        this.app.refreshNavbar();

        // Re-route to returnUrl
        this.router.navigate([this.returnUrl]);
      },
      error: (err) => {
        console.error('Error status:', err.status);
        console.error('Error body:', err.error);
        this.isLoading = false;
      },
    });
  }

  goToRegistration() {
    this.router.navigate(['/registration']);
  }
}
