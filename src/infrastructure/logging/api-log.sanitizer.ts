/** Tùy chọn cần cho việc làm sạch body (tập con của ApiLoggingOptions). */
export interface SanitizeOptions {
  maxBodyLength: number;
  sensitiveFields: readonly string[];
}

/** Che field nhạy cảm trong JSON và cắt độ dài body (giống ApiLogSanitizer của .NET). */
export const ApiLogSanitizer = {
  masked: '***',
  truncatedSuffix: '…[truncated]',

  sanitize(
    body: string | null | undefined,
    contentType: string | null | undefined,
    options: SanitizeOptions,
  ): string | null {
    if (body === null || body === undefined || body.length === 0) return null;
    let text = body;

    if (contentType?.toLowerCase().includes('json') || looksLikeJson(body)) {
      text = ApiLogSanitizer.maskJson(body, options.sensitiveFields) ?? body;
    }

    return text.length > options.maxBodyLength
      ? text.slice(0, options.maxBodyLength) + ApiLogSanitizer.truncatedSuffix
      : text;
  },

  /** Trả `null` nếu không phải JSON hợp lệ (caller giữ nguyên body). So khớp tên field không phân biệt hoa thường. */
  maskJson(json: string, sensitiveFields: readonly string[]): string | null {
    let node: unknown;
    try {
      node = JSON.parse(json);
    } catch {
      return null;
    }
    const sensitive = new Set(sensitiveFields.map((f) => f.toLowerCase()));
    return JSON.stringify(mask(node, sensitive));
  },
};

function mask(node: unknown, sensitive: ReadonlySet<string>): unknown {
  if (Array.isArray(node)) return node.map((item) => mask(item, sensitive));
  if (node !== null && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      out[key] = sensitive.has(key.toLowerCase()) ? ApiLogSanitizer.masked : mask(value, sensitive);
    }
    return out;
  }
  return node;
}

function looksLikeJson(body: string): boolean {
  const trimmed = body.trimStart();
  return trimmed.startsWith('{') || trimmed.startsWith('[');
}
