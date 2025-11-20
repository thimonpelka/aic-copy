import {Component} from '@angular/core';
import {NgIf} from "@angular/common";
import {RouterLink} from "@angular/router";

@Component({
    selector: 'app-navbar',
    standalone: true,
    imports: [
        NgIf,
        RouterLink
    ],
    templateUrl: './navbar.component.html',
    styleUrl: './navbar.component.css'
})
export class NavbarComponent {
    isLoggedIn = false;
    username = "";

    ngOnInit() {
        this.checkLogin()
    }


    checkLogin(): void {
        const username = localStorage.getItem('username');
        const token = localStorage.getItem('id_token');
        console.log("checklogin: username - " + username + ", token - " + token);
        if (token && username) {
            this.isLoggedIn = true;
            this.username = username;
        } else {
            this.isLoggedIn = false;
        }
    }

}
