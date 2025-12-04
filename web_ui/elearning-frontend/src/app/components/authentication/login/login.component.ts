import {Component} from '@angular/core';
import {AuthenticationService} from '../../../services/exercise/authentication.service';
import {LoginDto} from '../../../dto/loginDto';
import {FormsModule} from '@angular/forms';
import {Router, RouterLink} from "@angular/router";
import {AppComponent} from "../../../app.component";
import {NgOptimizedImage} from '@angular/common';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    FormsModule,
    NgOptimizedImage
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {

  constructor(
    private authenticationService: AuthenticationService,
    private router: Router,
    private app: AppComponent,
  ) {
  }

  email = '';
  password = '';
  showPassword = false;

  login() {
    console.log("email: " + this.email + ", password: " + this.password);
    const loginDto = new LoginDto(this.email, this.password);
    this.app.refreshNavbar();
    this.authenticationService.login(loginDto).subscribe({
      next: (response) => {
        localStorage.setItem("id_token", response.id_token);
        localStorage.setItem("username", response.username)
        this.app.refreshNavbar();
        this.router.navigate(['home']);
      },
      error: (err) => {
        console.error("Error status:", err.status);
        console.error("Error body:", err.error);
      }
    });
  }

  goToRegistration() {
    this.router.navigate(['/registration']);
  }

}
