import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_METADATA = 'app:isPublic';

/**
 * Endpoint không cần đăng nhập (≈ `[AllowAnonymous]`). Có Bearer token hợp lệ thì vẫn nhận diện user
 * (audit / log API biết ai gọi). Bỏ qua cả `@HasPermission`.
 */
export const Public = () => SetMetadata(IS_PUBLIC_METADATA, true);
