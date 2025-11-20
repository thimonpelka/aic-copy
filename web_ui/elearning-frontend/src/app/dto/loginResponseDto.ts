export class LoginResponseDto {
    id_token: string
    access_token: string
    refresh_token: string
    username: string

    constructor(id_token: string,
                access_token: string,
                refresh_token: string,
                username: string) {
        this.id_token = id_token;
        this.access_token = access_token;
        this.refresh_token = refresh_token;
        this.username = username;
    }

}
