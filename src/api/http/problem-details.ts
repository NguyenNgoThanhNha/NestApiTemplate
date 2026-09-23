import type { Request, Response } from 'express';
import { traceIdOf } from './trace-id';

/** RFC 9457 ProblemDetails — cùng dạng ASP.NET Core trả (type, title, status, detail, instance, traceId, errors). */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  traceId: string;
  errors?: Record<string, string[]>;
}

/** Link `type` mặc định theo status (giống ProblemDetailsDefaults của ASP.NET Core). */
const TYPE_BY_STATUS: Record<number, string> = {
  400: 'https://tools.ietf.org/html/rfc9110#section-15.5.1',
  401: 'https://tools.ietf.org/html/rfc9110#section-15.5.2',
  403: 'https://tools.ietf.org/html/rfc9110#section-15.5.4',
  404: 'https://tools.ietf.org/html/rfc9110#section-15.5.5',
  405: 'https://tools.ietf.org/html/rfc9110#section-15.5.6',
  406: 'https://tools.ietf.org/html/rfc9110#section-15.5.7',
  408: 'https://tools.ietf.org/html/rfc9110#section-15.5.9',
  409: 'https://tools.ietf.org/html/rfc9110#section-15.5.10',
  412: 'https://tools.ietf.org/html/rfc9110#section-15.5.13',
  413: 'https://tools.ietf.org/html/rfc9110#section-15.5.14',
  415: 'https://tools.ietf.org/html/rfc9110#section-15.5.16',
  422: 'https://tools.ietf.org/html/rfc9110#section-15.5.21',
  426: 'https://tools.ietf.org/html/rfc9110#section-15.5.22',
  429: 'https://tools.ietf.org/html/rfc6585#section-4',
  500: 'https://tools.ietf.org/html/rfc9110#section-15.6.1',
  502: 'https://tools.ietf.org/html/rfc9110#section-15.6.3',
  503: 'https://tools.ietf.org/html/rfc9110#section-15.6.4',
  504: 'https://tools.ietf.org/html/rfc9110#section-15.6.5',
};

/** Tiêu đề theo status (tiếng Việt, giống GlobalExceptionHandler .NET). */
export const TITLE_BY_STATUS: Record<number, string> = {
  400: 'Dữ liệu không hợp lệ',
  401: 'Chưa xác thực',
  403: 'Không đủ quyền',
  404: 'Không tìm thấy',
  405: 'Phương thức không được hỗ trợ',
  409: 'Xung đột nghiệp vụ',
  413: 'Dữ liệu gửi lên quá lớn',
  415: 'Định dạng dữ liệu không được hỗ trợ',
  429: 'Quá nhiều request',
  500: 'Lỗi hệ thống',
  503: 'Dịch vụ tạm thời không khả dụng',
};

export function createProblem(
  req: Request,
  status: number,
  options: { title?: string; detail?: string; errors?: Record<string, string[]> } = {},
): ProblemDetails {
  const problem: ProblemDetails = {
    type: TYPE_BY_STATUS[status] ?? 'about:blank',
    title: options.title ?? TITLE_BY_STATUS[status] ?? (status >= 500 ? TITLE_BY_STATUS[500] : 'Request không hợp lệ'),
    status,
    ...(options.detail !== undefined ? { detail: options.detail } : {}),
    instance: req.path,
    traceId: traceIdOf(req),
  };
  if (options.errors) problem.errors = options.errors;
  return problem;
}

export function writeProblem(res: Response, problem: ProblemDetails): void {
  if (res.headersSent) return;
  res.status(problem.status).type('application/problem+json').send(JSON.stringify(problem));
}
