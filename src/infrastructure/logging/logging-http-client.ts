import { Injectable, Logger } from '@nestjs/common';

export interface HttpRequestOptions extends RequestInit {
  /** Mặc định 30 giây. */
  timeoutMs?: number;
}

/**
 * HTTP client cho mọi lời gọi ra hệ thống ngoài (≈ `LoggingDelegatingHandler` của .NET, RULES.md §8.5):
 * log method, URL (bỏ query string để không lộ token), status, thời gian; lỗi / status ≥ 400 log cảnh báo.
 * Không log body. Inject `LoggingHttpClient` thay vì gọi `fetch` trực tiếp.
 */
@Injectable()
export class LoggingHttpClient {
  private readonly logger = new Logger('HttpClient');

  async fetch(url: string | URL, options: HttpRequestOptions = {}): Promise<Response> {
    const { timeoutMs = 30_000, ...init } = options;
    const method = (init.method ?? 'GET').toUpperCase();
    const target = new URL(url);
    const logUrl = `${target.origin}${target.pathname}`;
    const started = performance.now();

    try {
      const response = await fetch(target, { ...init, signal: init.signal ?? AbortSignal.timeout(timeoutMs) });
      const durationMs = Math.round(performance.now() - started);
      const fields = { method, url: logUrl, status: response.status, durationMs };
      if (response.ok) this.logger.log(fields, 'HTTP call completed');
      else this.logger.warn(fields, 'HTTP call returned an error status');
      return response;
    } catch (error) {
      const durationMs = Math.round(performance.now() - started);
      this.logger.warn({ err: error, method, url: logUrl, durationMs }, 'HTTP call failed');
      throw error;
    }
  }

  async getJson<T>(url: string | URL, options: HttpRequestOptions = {}): Promise<T> {
    const response = await this.fetch(url, { ...options, headers: { Accept: 'application/json', ...options.headers } });
    if (!response.ok) throw new Error(`HTTP ${response.status} khi gọi ${new URL(url).pathname}`);
    return (await response.json()) as T;
  }
}
