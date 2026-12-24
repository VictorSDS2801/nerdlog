import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { PasswordHasher } from './application/ports/password-hasher';
import { RegistrationService } from './application/services/registration.service';
import { UserProfileService } from './application/services/user-profile.service';
import { UserRepository } from './domain/repositories/user.repository';
import { MongooseUserRepository } from './infrastructure/persistence/mongoose-user.repository';
import { UserDocument, UserSchema } from './infrastructure/persistence/user.schema';
import { Argon2PasswordHasher } from './infrastructure/security/argon2-password-hasher';
import { InternalUsersController } from './presentation/http/internal-users.controller';

@Module({
  imports: [MongooseModule.forFeature([{ name: UserDocument.name, schema: UserSchema }])],
  controllers: [InternalUsersController],
  providers: [
    RegistrationService,
    UserProfileService,
    { provide: UserRepository, useClass: MongooseUserRepository },
    { provide: PasswordHasher, useClass: Argon2PasswordHasher },
  ],
  exports: [RegistrationService, UserRepository, PasswordHasher],
})
export class UsersModule {}
