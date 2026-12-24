import { Injectable } from '@nestjs/common';

import { RegistrationService } from '../../../users/application/services/registration.service';
import type { RegisterInput } from '../../../users/application/services/registration.service';
import { SessionService } from './session.service';
import type { Session } from './session.service';

@Injectable()
export class SignUpService {
  constructor(
    private readonly registration: RegistrationService,
    private readonly sessions: SessionService,
  ) {}

  async signUp(input: RegisterInput): Promise<Session> {
    const user = await this.registration.register(input);
    return this.sessions.start(user);
  }
}
