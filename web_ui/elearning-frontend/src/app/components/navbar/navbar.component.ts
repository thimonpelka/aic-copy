import {Component} from '@angular/core';
import {NgIf, NgOptimizedImage} from "@angular/common";
import {RouterLink, Router} from "@angular/router";
import {AuthenticationService} from '../../services/exercise/authentication.service';


@Component({
    selector: 'app-navbar',
    standalone: true,
    imports: [
        NgIf,
        RouterLink,
        NgOptimizedImage,
    ],
    templateUrl: './navbar.component.html',
    styleUrl: './navbar.component.css'
})
export class NavbarComponent {
    isLoggedIn = false;
    username = "";
    profileImage: string | null ='';

    constructor(private authenticationService: AuthenticationService,
                private router: Router) {
    }
    ngOnInit() {
        this.checkLogin()
    }

    checkLogin(): void {
        const username = localStorage.getItem('username');
        const token = localStorage.getItem('id_token');
        console.log("checklogin: username - " + username + ", token - " + token);
        if (token && username) {
            this.authenticationService.getImageDownloadURL(username).subscribe(url=>{
              console.log(url);
              this.profileImage = url;
            })
            this.isLoggedIn = true;
            this.username = username;
        } else {
            this.isLoggedIn = false;
            this.profileImage = null;
        }
    }
    logout(){
      console.log("logout");
      localStorage.removeItem("id_token");
      localStorage.removeItem("username");
      this.checkLogin();
      this.router.navigate(['/login']);
    }

}
