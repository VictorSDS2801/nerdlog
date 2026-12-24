import { UserProfileService } from '../../../../modules/users/application/services/user-profile.service';
import { User } from '../../../../modules/users/domain/entities/user.entity';
import { UserNotFoundError } from '../../../../modules/users/domain/errors/user.errors';
import { InMemoryUserRepository } from '../../../support/fakes';

describe('UserProfileService', () => {
  let users: InMemoryUserRepository;
  let service: UserProfileService;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    service = new UserProfileService(users);
  });

  it('returns the user with the given id', async () => {
    const user = User.create({
      email: 'victor@example.com',
      username: 'victor',
      passwordHash: 'h',
    });
    await users.save(user);

    await expect(service.getById(user.id)).resolves.toBe(user);
  });

  it('throws UserNotFoundError when there is no such user', async () => {
    await expect(service.getById('missing')).rejects.toBeInstanceOf(UserNotFoundError);
  });

  it('exposes a stable error code', async () => {
    await expect(service.getById('missing')).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});
