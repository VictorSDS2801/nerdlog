export abstract class IdentityGateway {
  abstract isHealthy(): Promise<boolean>;
}
