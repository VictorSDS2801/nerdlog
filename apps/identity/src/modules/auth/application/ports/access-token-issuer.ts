export interface IssuedAccessToken {
  accessToken: string;
  expiresInSeconds: number;
}

export abstract class AccessTokenIssuer {
  abstract issue(userId: string): IssuedAccessToken;
}
