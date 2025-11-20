import {Component} from '@angular/core';
import {AuthenticationService} from '../../../services/exercise/authentication.service';
import {LoginDto} from '../../../dto/loginDto';
import {FormsModule} from '@angular/forms';
import {Router, RouterLink} from "@angular/router";

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {

  constructor(
    private authenticationService: AuthenticationService,
    private router: Router
  ) {
  }

  email = '';
  password = '';
  showPassword = false;

  login() {
    console.log("email: " + this.email + ", password: " + this.password);
    const loginDto = new LoginDto(this.email, this.password);
    this.authenticationService.login(loginDto).subscribe({
      next: (response) => {
        //TODO remove token from log
        //TODO save token somewhere (cache, session,...)
        console.log("id_token:", response.id_token);
        localStorage.setItem("id_token", response.id_token);
        localStorage.setItem("username: ", response.username)
        this.router.navigate(['home']);
      },
      error: (err) => {
        console.error("Error status:", err.status);
        console.error("Error body:", err.error);
      }
    });
  }

}
