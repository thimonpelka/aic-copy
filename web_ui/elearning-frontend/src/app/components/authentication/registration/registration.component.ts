import { Component } from '@angular/core';
import {FormsModule, NgForm} from '@angular/forms';
import {RegistrationDto} from '../../../dto/registrationDto';
import {AuthenticationService} from '../../../services/exercise/authentication.service';
import {Router} from '@angular/router';
@Component({
  selector: 'app-registration',
  standalone: true,
  imports: [
    FormsModule
  ],
  templateUrl: './registration.component.html',
  styleUrl: './registration.component.css'
})
export class RegistrationComponent {
  constructor(
    private authenticationService: AuthenticationService,
    private router: Router,
  ){
  }

  firstName = '';
  lastName = '';
  email = '';
  password = '';
  confirmPassword = '';
  showPassword = false;


  submitRegistration(){
    if(this.ValidatePassword()){
      const username = this.firstName + " " + this.lastName;
      const registrationDto = new RegistrationDto(username, this.password, this.email);
      this.authenticationService.register(registrationDto).subscribe({
        next: (response) => {
          console.log("Username:", response.username);
          console.log("message:", response.message);
          this.router.navigate(['login']);
        },
        error: (err) => {
          // also logs status for errors
          console.error("Error status:", err.status);
          console.error("Error body:", err.error);
        }
      });
    }
    else {
      //error notification + reset password field?
    }
  }

  ValidatePassword(): boolean{
    return this.password === this.confirmPassword;
  }

}
