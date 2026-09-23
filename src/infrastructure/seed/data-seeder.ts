import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { IPasswordHasher } from '../../application/common/interfaces/services.interface';
import { IUnitOfWork } from '../../application/common/interfaces/unit-of-work.interface';
import { securityConfig } from '../../config/security.config';
import { ConstActivity } from '../../domain/constants/const-activity';
import { ConstRole } from '../../domain/constants/const-role';
import { normalizeEmail } from '../../domain/sys/account.rules';
import { isAdminRole } from '../../domain/sys/role.rules';

/**
 * Seed dữ liệu hệ thống (chạy mỗi lần khởi động, idempotent — giống DataSeeder .NET):
 * - Đồng bộ `ConstActivity.all` → Sys_Activity (thêm mã mới, cập nhật tên; không xóa mã cũ).
 * - Role hệ thống (Admin + `ConstRole.defaultPermissions`) — quyền mặc định chỉ gán khi role mới được tạo.
 * - Tài khoản admin đầu tiên từ cấu hình SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD (nếu email chưa tồn tại).
 * - Dữ liệu nghiệp vụ mẫu: thêm vào `seedBusinessData`.
 */
@Injectable()
export class DataSeeder {
  private readonly logger = new Logger(DataSeeder.name);

  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly hasher: IPasswordHasher,
    @Inject(securityConfig.KEY) private readonly options: ConfigType<typeof securityConfig>,
  ) {}

  async seed(includeDemoData: boolean): Promise<void> {
    await this.unitOfWork.executeInTransaction(async () => {
      const activities = await this.syncActivities();
      const adminRoleId = await this.ensureRoles(activities);
      await this.ensureAdminAccount(adminRoleId);
      if (includeDemoData) await this.seedBusinessData();
    });
    this.logger.log('Data seeding completed');
  }

  private async syncActivities(): Promise<Map<string, string>> {
    const repo = this.unitOfWork.repository('sysActivity');
    const existing = await repo.findMany({ select: { id: true, code: true, name: true, description: true } });
    const byCode = new Map(existing.map((a) => [a.code.toUpperCase(), a]));
    const ids = new Map(existing.map((a) => [a.code.toUpperCase(), a.id]));

    for (const def of ConstActivity.all) {
      const current = byCode.get(def.code.toUpperCase());
      if (current) {
        if (current.name !== def.name || current.description !== def.description) {
          await repo.update({ where: { id: current.id }, data: { name: def.name, description: def.description } });
        }
      } else {
        const created = await repo.create({
          data: {
            code: def.code,
            name: def.name,
            description: def.description,
            applicationName: ConstActivity.applicationName,
          },
          select: { id: true },
        });
        ids.set(def.code.toUpperCase(), created.id);
      }
    }
    return ids;
  }

  /** Trả về Id của role Admin. */
  private async ensureRoles(activities: Map<string, string>): Promise<string> {
    const repo = this.unitOfWork.repository('sysRole');
    const roles = await repo.findMany({ select: { id: true, name: true, roleType: true } });

    let admin = roles.find((r) => isAdminRole(r));
    if (!admin) {
      admin = await repo.create({
        data: {
          name: ConstRole.admin,
          description: 'Quản trị hệ thống — toàn quyền',
          roleType: ConstRole.adminRoleType,
        },
        select: { id: true, name: true, roleType: true },
      });
    }

    for (const [roleName, permissions] of Object.entries(ConstRole.defaultPermissions)) {
      if (roles.some((r) => r.name.toLowerCase() === roleName.toLowerCase())) continue; // không ghi đè cấu hình đã chỉnh

      await repo.create({
        data: {
          name: roleName,
          description: `Role mặc định: ${roleName}`,
          roleActivities: {
            create: permissions.map(([code, flags]) => ({
              activityId: activities.get(code.toUpperCase())!,
              c: flags.includes('C'),
              r: flags.includes('R'),
              u: flags.includes('U'),
              d: flags.includes('D'),
            })),
          },
        },
      });
    }
    return admin.id;
  }

  private async ensureAdminAccount(adminRoleId: string): Promise<void> {
    const { seedAdminEmail, seedAdminPassword, seedAdminFullName } = this.options;
    if (!seedAdminEmail || !seedAdminPassword) return;

    const email = normalizeEmail(seedAdminEmail);
    const accounts = this.unitOfWork.repository('sysAccount');
    if ((await accounts.count({ where: { email } })) > 0) return;

    await accounts.create({
      data: {
        email,
        fullName: seedAdminFullName || 'Administrator',
        passwordHash: await this.hasher.hash(seedAdminPassword),
        userRoles: { create: [{ roleId: adminRoleId }] },
      },
    });
    this.logger.warn({ email }, 'Seeded admin account — đổi mật khẩu ngay sau khi đăng nhập lần đầu');
  }

  /** Dữ liệu nghiệp vụ mẫu cho môi trường dev (danh mục, cấu hình...). */
  private async seedBusinessData(): Promise<void> {
    // Thêm dữ liệu mẫu tại đây.
  }
}
