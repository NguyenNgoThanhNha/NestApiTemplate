import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { apiLoggingConfig } from '../../config/api-logging.config';

/** Một dòng Sys_LogApi chờ ghi. */
export interface ApiLogEntry {
  module: string;
  traceId: string;
  ip: string | null;
  userId: string | null;
  userName: string | null;
  method: string;
  url: string;
  statusCode: number;
  durationMs: number;
  request: string | null;
  response: string | null;
  userAgent: string | null;
  createdDate: Date;
}

/**
 * Hàng đợi trong bộ nhớ (≈ bounded Channel, FullMode = DropOldest): middleware ghi vào, writer nền đọc ra
 * → request không phải chờ DB log.
 */
@Injectable()
export class ApiLogQueue {
  private readonly items: ApiLogEntry[] = [];
  private readonly capacity: number;
  private dropped = 0;

  constructor(@Inject(apiLoggingConfig.KEY) options: ConfigType<typeof apiLoggingConfig>) {
    this.capacity = Math.max(100, options.queueCapacity);
  }

  /** Luôn nhận; đầy thì bỏ bản ghi cũ nhất. Trả `false` nếu đã phải bỏ bản ghi. */
  enqueue(entry: ApiLogEntry): boolean {
    this.items.push(entry);
    if (this.items.length > this.capacity) {
      this.items.shift();
      this.dropped++;
      return false;
    }
    return true;
  }

  /** Lấy tối đa `max` bản ghi đầu hàng đợi. */
  take(max: number): ApiLogEntry[] {
    return this.items.splice(0, max);
  }

  get size(): number {
    return this.items.length;
  }

  get droppedCount(): number {
    return this.dropped;
  }
}
