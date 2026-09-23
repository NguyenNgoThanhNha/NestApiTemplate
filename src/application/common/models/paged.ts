import { Query } from '@nestjs/cqrs';
import { Type } from 'class-transformer';
import { IsInt, IsOptional } from 'class-validator';

/** Kết quả phân trang: `{ items, totalCount, page, pageSize }` (RULES.md §3.6). */
export class PagedResult<T> {
  constructor(
    readonly items: T[],
    readonly totalCount: number,
    readonly page: number,
    readonly pageSize: number,
  ) {}

  /** Đếm + lấy trang song song. `fetch(skip, take)` phải có `orderBy` ổn định. */
  static async create<T>(
    query: { safePage: number; safePageSize: number },
    count: () => Promise<number>,
    fetch: (skip: number, take: number) => Promise<T[]>,
  ): Promise<PagedResult<T>> {
    const page = query.safePage;
    const pageSize = query.safePageSize;
    const [totalCount, items] = await Promise.all([count(), fetch((page - 1) * pageSize, pageSize)]);
    return new PagedResult(items, totalCount, page, pageSize);
  }
}

/**
 * Query phân trang cơ sở (lấy từ query string) — `pageSize` tối đa 100, vượt thì bị kẹp lại
 * (giống SafePage / SafePageSize của .NET).
 */
export abstract class PagedQuery<TResult> extends Query<TResult> {
  static readonly maxPageSize = 100;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number = 20;

  get safePage(): number {
    return Math.max(1, this.page ?? 1);
  }

  get safePageSize(): number {
    return Math.min(Math.max(1, this.pageSize ?? 20), PagedQuery.maxPageSize);
  }
}
