import type { NextFunction, Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import './express-request';

const TRACEPARENT = /^00-([0-9a-f]{32})-[0-9a-f]{16}-([0-9a-f]{2})$/;

/**
 * Sinh trace id dạng W3C `traceparent` (`00-<trace-id>-<span-id>-<flags>`) giống `Activity.Current.Id` của .NET.
 * Có header `traceparent` từ client/gateway thì giữ trace-id, sinh span-id mới.
 */
export function createTraceId(incoming?: string | string[]): string {
  const header = Array.isArray(incoming) ? incoming[0] : incoming;
  const match = header ? TRACEPARENT.exec(header.trim().toLowerCase()) : null;
  const traceId = match && !/^0+$/.test(match[1]) ? match[1] : randomBytes(16).toString('hex');
  const flags = match ? match[2] : '00';
  return `00-${traceId}-${randomBytes(8).toString('hex')}-${flags}`;
}

export function traceIdOf(req: Request): string {
  req.traceId ??= createTraceId(req.headers.traceparent);
  return req.traceId;
}

/** Middleware ĐẦU TIÊN của pipeline: gán trace id cho request. */
export function traceIdMiddleware(req: Request, _res: Response, next: NextFunction): void {
  traceIdOf(req);
  next();
}
