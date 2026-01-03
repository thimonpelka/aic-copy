export class LoginResponseDto {
  id_token: string;
  access_token: string;
  refresh_token: string;
  expires_in: number;
  username: string;

  constructor(
    id_token: string,
    access_token: string,
    refresh_token: string,
    username: string,
    expires_in: number
  ) {
    this.id_token = id_token;
    this.access_token = access_token;
    this.refresh_token = refresh_token;
    this.username = username;
    this.expires_in = expires_in;
  }
}
