import { Component } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RegistrationDto } from '../../../dto/registrationDto';
import { AuthenticationService } from '../../../services/exercise/authentication.service';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
@Component({
  selector: 'app-registration',
  standalone: true,
  imports: [FormsModule, RouterLink, CommonModule],
  templateUrl: './registration.component.html',
  styleUrl: './registration.component.css',
})
export class RegistrationComponent {
  constructor(
    private authenticationService: AuthenticationService,
    private router: Router,
  ) { }

  MAX_SIZE = 1024 * 1024;
  firstName = '';
  lastName = '';
  email = '';
  password = '';
  confirmPassword = '';
  showPassword = false;
  selectedFile?: File;

  isLoading = false;

  submitRegistration() {
    this.isLoading = true;

    if (this.ValidatePassword()) {
      const username = this.firstName + ' ' + this.lastName;
      const registrationDto = new RegistrationDto(
        username,
        this.password,
        this.email,
      );
      this.authenticationService.register(registrationDto).subscribe({
        next: (response) => {
          this.upload(response.username);
          console.log('Username:', response.username);
          console.log('message:', response.message);
          this.router.navigate(['login']);
        },
        error: (err) => {
          // also logs status for errors
          console.error('Error status:', err.status);
          console.error('Error body:', err.error);
          this.isLoading = false;
        },
      });
    } else {
      this.isLoading = false;
      //error notification + reset password field?
    }
  }

  ValidatePassword(): boolean {
    return this.password === this.confirmPassword;
  }

  upload(name: string) {
    if (this.selectedFile) {
      this.authenticationService.getImageUploadURL(name).subscribe((url) => {
        if (this.selectedFile) {
          console.log(url);
          this.authenticationService
            .uploadImage(url, this.selectedFile)
            .subscribe({
              next: () => console.log('Upload successful!'),
              error: (err) => console.error('Upload failed', err),
            });
        }
      });
    }
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    if (file.size > this.MAX_SIZE) {
      alert('File is too large. Maximum size is 1 MB.');
      return;
    }

    this.selectedFile = file;
  }
}
