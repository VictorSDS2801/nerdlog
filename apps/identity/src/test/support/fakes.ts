import { AccessTokenIssuer } from '../../modules/auth/application/ports/access-token-issuer';
import type { IssuedAccessToken } from '../../modules/auth/application/ports/access-token-issuer';
import { RefreshTokenGenerator } from '../../modules/auth/application/ports/refresh-token-generator';
import type { GeneratedRefreshToken } from '../../modules/auth/application/ports/refresh-token-generator';
import type { RefreshToken } from '../../modules/auth/domain/entities/refresh-token.entity';
import { RefreshTokenRepository } from '../../modules/auth/domain/repositories/refresh-token.repository';
import { PasswordHasher } from '../../modules/users/application/ports/password-hasher';
import type { User } from '../../modules/users/domain/entities/user.entity';
import { UserRepository } from '../../modules/users/domain/repositories/user.repository';

export class InMemoryUserRepository extends UserRepository {
  readonly saved: User[] = [];

  override findById(id: string): Promise<User | null> {
    return Promise.resolve(this.saved.find((user) => user.id === id) ?? null);
  }

  override findByEmail(email: string): Promise<User | null> {
    return Promise.resolve(this.saved.find((user) => user.email === email) ?? null);
  }

  override findByUsername(username: string): Promise<User | null> {
    return Promise.resolve(this.saved.find((user) => user.username === username) ?? null);
  }

  override save(user: User): Promise<void> {
    this.saved.push(user);
    return Promise.resolve();
  }
}

export class FakePasswordHasher extends PasswordHasher {
  hashCalls = 0;
  verifyCalls = 0;

  override hash(plain: string): Promise<string> {
    this.hashCalls += 1;
    return Promise.resolve(`hashed:${plain}`);
  }

  override verify(hash: string, plain: string): Promise<boolean> {
    this.verifyCalls += 1;
    return Promise.resolve(hash === `hashed:${plain}`);
  }
}

export class FakeAccessTokenIssuer extends AccessTokenIssuer {
  override issue(userId: string): IssuedAccessToken {
    return { accessToken: `access-for-${userId}`, expiresInSeconds: 900 };
  }
}

export class FakeRefreshTokenGenerator extends RefreshTokenGenerator {
  private counter = 0;

  override generate(): GeneratedRefreshToken {
    this.counter += 1;
    const token = `raw-token-${this.counter}`;
    return { token, tokenHash: this.hash(token) };
  }

  override hash(token: string): string {
    return `hash:${token}`;
  }
}

export class InMemoryRefreshTokenRepository extends RefreshTokenRepository {
  tokens: RefreshToken[] = [];

  override save(token: RefreshToken): Promise<void> {
    this.tokens.push(token);
    return Promise.resolve();
  }

  override findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    return Promise.resolve(this.tokens.find((token) => token.tokenHash === tokenHash) ?? null);
  }

  override consume(tokenHash: string, now: Date): Promise<RefreshToken | null> {
    const current = this.tokens.find(
      (token) => token.tokenHash === tokenHash && !token.wasSpent() && !token.isExpired(now),
    );
    if (!current) {
      return Promise.resolve(null);
    }
    const used = current.markUsed(now);
    this.tokens = this.tokens.map((token) => (token === current ? used : token));
    return Promise.resolve(used);
  }

  override revokeFamily(familyId: string, now: Date): Promise<void> {
    this.tokens = this.tokens.map((token) =>
      token.familyId === familyId ? token.revoke(now) : token,
    );
    return Promise.resolve();
  }
}
