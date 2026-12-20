import type { User } from '../entities/user.entity';

export abstract class UserRepository {
  abstract findById(id: string): Promise<User | null>;
  abstract findByEmail(email: string): Promise<User | null>;
  abstract findByUsername(username: string): Promise<User | null>;

  /**
   * Inserts or updates the user.
   * @throws EmailAlreadyInUseError when another user already has the e-mail.
   * @throws UsernameAlreadyInUseError when another user already has the username.
   */
  abstract save(user: User): Promise<void>;
}
