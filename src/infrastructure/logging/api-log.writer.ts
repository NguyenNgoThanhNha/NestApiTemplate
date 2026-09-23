import { Inject, Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { IUnitOfWork } from '../../application/common/interfaces/unit-of-work.interface';
import { apiLoggingConfig } from '../../config/api-logging.config';
import { securityConfig } from '../../config/security.config';
import { Clock } from '../../domain/common/clock';
import { ApiLogQueue } from './api-log.queue';

const BATCH_SIZE = 100;
const FLUSH_INTERVAL_MS = 2_000;
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
const CLEANUP_INITIAL_DELAY_MS = 30_000;

/**
 * Đọc hàng đợi và ghi Sys_LogApi theo lô (mỗi 2 giây, 100 bản ghi / lần insert) — ≈ ApiLogWriterService.
 * Lỗi ghi log chỉ cảnh báo, KHÔNG bao giờ làm hỏng request (RULES.md §6.2, §8).
 */
@Injectable()
export class ApiLogWriter implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(ApiLogWriter.name);
  private timer?: NodeJS.Timeout;
  private flushing?: Promise<void>;

  constructor(
    private readonly queue: ApiLogQueue,
    private readonly unitOfWork: IUnitOfWork,
    @Inject(securityConfig.KEY) private readonly security: ConfigType<typeof securityConfig>,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.security.backgroundJobsEnabled) return;
    this.timer = setInterval(() => void this.flush(), FLUSH_INTERVAL_MS);
    this.timer.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.flush(); // ghi nốt khi app tắt
  }

  /** Ghi hết những gì đang có trong hàng đợi. An toàn khi gọi đồng thời. */
  flush(): Promise<void> {
    this.flushing ??= this.drain().finally(() => (this.flushing = undefined));
    return this.flushing;
  }

  private async drain(): Promise<void> {
    while (this.queue.size > 0) {
      const batch = this.queue.take(BATCH_SIZE);
      try {
        await this.unitOfWork.repository('sysLogApi').createMany({ data: batch });
      } catch (error) {
        this.logger.warn({ err: error, count: batch.length }, 'Failed to write API log entries');
        return;
      }
    }
  }
}

/** Mỗi ngày xóa log API cũ hơn retentionDays (xóa cứng — Sys_LogApi không có xóa mềm). */
@Injectable()
export class ApiLogCleanup implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(ApiLogCleanup.name);
  private timers: NodeJS.Timeout[] = [];

  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly clock: Clock,
    @Inject(apiLoggingConfig.KEY) private readonly options: ConfigType<typeof apiLoggingConfig>,
    @Inject(securityConfig.KEY) private readonly security: ConfigType<typeof securityConfig>,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.security.backgroundJobsEnabled) return;
    const first = setTimeout(() => {
      void this.run();
      const daily = setInterval(() => void this.run(), CLEANUP_INTERVAL_MS);
      daily.unref();
      this.timers.push(daily);
    }, CLEANUP_INITIAL_DELAY_MS);
    first.unref();
    this.timers.push(first);
  }

  onApplicationShutdown(): void {
    this.timers.forEach((t) => clearTimeout(t));
  }

  async run(): Promise<number> {
    try {
      const retentionDays = Math.max(1, this.options.retentionDays);
      const cutoff = new Date(this.clock.now().getTime() - retentionDays * 24 * 60 * 60 * 1000);
      const { count } = await this.unitOfWork
        .repository('sysLogApi')
        .deleteMany({ where: { createdDate: { lt: cutoff } } });
      if (count > 0) this.logger.log({ count, cutoff }, 'Deleted old API log entries');
      return count;
    } catch (error) {
      this.logger.warn({ err: error }, 'API log cleanup failed');
      return 0;
    }
  }
}
