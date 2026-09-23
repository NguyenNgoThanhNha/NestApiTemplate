import { Injectable, Logger } from '@nestjs/common';
import { IUnitOfWork } from '../../application/common/interfaces/unit-of-work.interface';

/** Kiểm tra kết nối DB (≈ AddHealthChecks().AddDbContextCheck<>()). */
@Injectable()
export class DatabaseHealthCheck {
  private readonly logger = new Logger(DatabaseHealthCheck.name);

  constructor(private readonly unitOfWork: IUnitOfWork) {}

  async isHealthy(): Promise<boolean> {
    try {
      await this.unitOfWork.db.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      this.logger.warn({ err: error }, 'Database health check failed');
      return false;
    }
  }
}
