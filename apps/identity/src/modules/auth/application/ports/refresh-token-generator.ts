export interface GeneratedRefreshToken {
  token: string;
  tokenHash: string;
}

export abstract class RefreshTokenGenerator {
  abstract generate(): GeneratedRefreshToken;
  abstract hash(token: string): string;
}
