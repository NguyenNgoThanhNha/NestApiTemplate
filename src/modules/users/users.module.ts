import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UserController } from './controllers/user.controller';
import { UsersService } from './services/users.service';

@Module({
  imports: [AuthModule],
  controllers: [UserController],
  providers: [UsersService],
})
export class UsersModule {}
