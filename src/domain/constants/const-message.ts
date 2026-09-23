/** Câu thông báo dùng chung (giống ConstMessage của .NET). `{0}`, `{1}` thay bằng `formatMessage`. */
export const ConstMessage = {
  notFound: "{0} '{1}' không tồn tại.",
  forbidden: 'Bạn không có quyền thực hiện thao tác này.',
  unauthorized: 'Chưa xác thực hoặc thông tin đăng nhập không hợp lệ.',
  invalidCredentials: 'Email hoặc mật khẩu không đúng.',
  emailExists: 'Email đã được sử dụng.',
  concurrencyConflict: 'Dữ liệu đã được người khác cập nhật. Vui lòng tải lại.',
  validationFailed: 'Dữ liệu không hợp lệ.',
  internalError: 'Đã có lỗi xảy ra. Vui lòng thử lại hoặc liên hệ quản trị viên kèm traceId.',
} as const;

export function formatMessage(template: string, ...args: Array<string | number | boolean>): string {
  return template.replace(/\{(\d+)\}/g, (_m, i: string) => String(args[Number(i)] ?? ''));
}
