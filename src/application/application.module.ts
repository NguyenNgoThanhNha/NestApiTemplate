import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { ApiLogsFeature } from './features/v1/api-logs';
import { AuthFeature } from './features/v1/auth';
import { RolesFeature } from './features/v1/roles';
import { UsersFeature } from './features/v1/users';

/**
 * Tầng Application: mọi Command/Query handler (≈ AddApplication() + MediatR assembly scan).
 * Feature mới: tạo `features/v1/<feature>/index.ts` export mảng handler rồi thêm vào đây.
 */
@Module({
  imports: [CqrsModule.forRoot()],
  providers: [...AuthFeature, ...RolesFeature, ...UsersFeature, ...ApiLogsFeature],
})
export class ApplicationModule {}
