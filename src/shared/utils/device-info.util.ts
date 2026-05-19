import { Request } from 'express';
import { APIResourceRequest, CommonMessage } from '../constants/api-resource.constant';
import { AppException } from '../exceptions/app.exception';

/**
 * Thông tin thiết bị đọc từ HTTP headers — tương đương `UserDeviceRequest` (.NET).
 * Mobile app gửi kèm mỗi request (login, API có auth).
 */
export interface UserDeviceRequest {
  deviceUUID: string;
  appName?: string;
  appBuild?: string;
  appVersion?: string;
  deviceOS?: string;
  devicePlatform?: string;
  deviceModel?: string;
  deviceName?: string;
  pushToken?: string;
  isNotify?: boolean;
  deviceLocation?: string;
}

/**
 * Dữ liệu thiết bị rút gọn dùng khi lưu `SysDevice` / validate refresh token.
 * Tương đương `DeviceInfoRequest` (.NET).
 */
export interface DeviceInfoRequest {
  udid: string;
  deviceName?: string;
  osName?: string;
  osVersion?: string;
  deviceType?: string;
  deviceDescription?: string;
}

/** Đọc một header (hỗ trợ giá trị dạng mảng do proxy gửi) */
function getHeader(request: Request, key: string): string | undefined {
  const value = request.headers[key];
  if (Array.isArray(value)) return value[0];
  return value;
}

/**
 * Đọc toàn bộ header thiết bị từ request.
 * **Bắt buộc** có `X_DEVICE_UDID` — thiếu sẽ ném `AppException` (giống `BaseController.GetRequestDeviceInfo`).
 */
export function getRequestDeviceInfo(request: Request): UserDeviceRequest {
  const deviceUUID = getHeader(request, APIResourceRequest.X_DEVICE_UDID);
  if (!deviceUUID?.trim()) {
    throw new AppException(
      CommonMessage.Message_Required.replace('{0}', APIResourceRequest.X_DEVICE_UDID),
    );
  }

  const pushToken = getHeader(request, APIResourceRequest.X_PUSH_TOKEN);

  return {
    deviceUUID,
    appName: getHeader(request, APIResourceRequest.X_APP_NAME),
    appBuild: getHeader(request, APIResourceRequest.X_APP_BUILD),
    appVersion: getHeader(request, APIResourceRequest.X_APP_VERSION),
    deviceOS: getHeader(request, APIResourceRequest.X_DEVICE_OS),
    devicePlatform: getHeader(request, APIResourceRequest.X_DEVICE_PLATFORM),
    deviceModel: getHeader(request, APIResourceRequest.X_DEVICE_MODEL),
    deviceName: getHeader(request, APIResourceRequest.X_DEVICE_NAME),
    pushToken,
    isNotify: !!pushToken?.trim(),
    deviceLocation: getHeader(request, APIResourceRequest.X_DEVICE_LOCATION),
  };
}

/**
 * Chuyển `UserDeviceRequest` (header) → `DeviceInfoRequest` (lưu DB / OTP).
 */
export function toDeviceInfoRequest(device: UserDeviceRequest): DeviceInfoRequest {
  return {
    udid: device.deviceUUID,
    deviceName: device.deviceName,
    osName: device.deviceOS,
    osVersion: device.devicePlatform,
  };
}
