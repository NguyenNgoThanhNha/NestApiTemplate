import { Global, Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StoredProcedureService } from './stored-procedure/stored-procedure.service';
import { UnitOfWork } from './unit-of-work/unit-of-work.service';

@Global()
@Module({
  providers: [PrismaService, StoredProcedureService, UnitOfWork],
  exports: [PrismaService, StoredProcedureService, UnitOfWork],
})
export class PersistenceModule {}
