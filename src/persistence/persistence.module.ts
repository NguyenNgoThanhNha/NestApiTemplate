import { Global, Module } from '@nestjs/common';
import { Clock, SystemClock } from '../domain/common/clock';
import { PrismaService } from './prisma.service';

/** Tầng Persistence: Prisma client + audit/soft-delete extension (≈ DbContext + interceptor). */
@Global()
@Module({
  providers: [{ provide: Clock, useClass: SystemClock }, PrismaService],
  exports: [Clock, PrismaService],
})
export class PersistenceModule {}
