import { Component } from '@angular/core';
import { NgIf, NgOptimizedImage } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { AuthenticationService } from '../../services/exercise/authentication.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [NgIf, RouterLink, NgOptimizedImage],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css',
})
export class NavbarComponent {
  isLoggedIn = false;
  username = '';
  profileImage: string | null = '';

  constructor(
    private authenticationService: AuthenticationService,
    private router: Router,
  ) { }

  ngOnInit() {
    this.checkLogin();
  }

  checkLogin(): void {
    this.isLoggedIn = this.authenticationService.isLoggedIn();
    this.username = this.authenticationService.getUsername();

    if (this.isLoggedIn) {
      this.authenticationService
        .getImageDownloadURL(this.username)
        .subscribe((url) => {
          console.log(url);
          this.profileImage = url;
        });
    } else {
      this.profileImage = null;
    }
  }

  logout() {
    this.authenticationService.logout();
    this.checkLogin();
    this.router.navigate(['/login']);
  }
}
