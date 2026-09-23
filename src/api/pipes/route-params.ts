import { HttpStatus, ParseIntPipe, ParseUUIDPipe } from '@nestjs/common';

/** `:id` phải là GUID — sai định dạng trả 404 như route constraint `{id:guid}` của .NET. */
export const GuidParam = new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND });

/** `:id` số nguyên (≈ `{id:long}`) — sai định dạng trả 404. */
export const LongParam = new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND });

/** Gán trường lấy từ route vào command (≈ `command with { Id = id }` của .NET). */
export function withRouteId<T extends { id: unknown }>(command: T, id: T['id']): T {
  command.id = id;
  return command;
}
