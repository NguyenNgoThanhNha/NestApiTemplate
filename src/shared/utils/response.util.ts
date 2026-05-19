import { BaseResponse, StatusCode, StatusMessage } from '../models/base-response.model';

/**
 * Tạo envelope phản hồi chuẩn khi thành công — tương đương `Utils.CreateResponseModel` (.NET).
 *
 * @param data Payload trả về client (object, mảng, boolean, ...)
 * @param totalRecord Tổng số bản ghi (phân trang); mặc định 0
 */
export function createResponseModel<T>(data: T, totalRecord = 0): BaseResponse<T> {
  return {
    StatusCode: StatusCode.Success,
    Message: StatusMessage.Success,
    Data: data,
    TotalRecord: totalRecord,
  };
}

/**
 * Tạo envelope lỗi — tương đương `Utils.CreateErrorModel` (.NET).
 * Thường dùng trong filter/exception handler thay vì throw trực tiếp.
 */
export function createErrorModel<T>(
  statusCode: StatusCode | number = StatusCode.Error,
  message: string = StatusMessage.Error,
): BaseResponse<T> {
  return {
    StatusCode: statusCode,
    Message: message,
    Data: undefined,
    TotalRecord: 0,
  };
}
