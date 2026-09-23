/**
 * Mã Activity (chức năng) cho phân quyền 6 bảng. Seeder đồng bộ `ConstActivity.all` vào Sys_Activity mỗi lần
 * khởi động (thêm mã mới, cập nhật tên; không xóa mã cũ). Thêm chức năng mới = thêm hằng số + một dòng trong
 * `all` (RULES.md §5.2). Không viết chuỗi mã trần trong code.
 */
export interface ActivityDefinition {
  code: string;
  name: string;
  description: string;
}

export const ConstActivity = {
  applicationName: 'NestApiTemplate',

  // --- Hệ thống (có sẵn trong template) ---
  user: 'USER',
  role: 'ROLE',
  apiLog: 'API_LOG',

  // --- Nghiệp vụ: thêm tại đây, ví dụ ---
  // product: 'PRODUCT',

  get all(): readonly ActivityDefinition[] {
    return [
      {
        code: ConstActivity.user,
        name: 'Người dùng',
        description: 'R: xem user · U: khóa/mở, gán role, cấp quyền riêng',
      },
      { code: ConstActivity.role, name: 'Vai trò', description: 'C: tạo · R: xem · U: sửa quyền role · D: xóa role' },
      { code: ConstActivity.apiLog, name: 'Log API', description: 'R: xem log request/response API để debug' },
      // { code: ConstActivity.product, name: 'Sản phẩm', description: 'C: thêm · R: xem · U: sửa · D: xóa' },
    ];
  },
} as const;
