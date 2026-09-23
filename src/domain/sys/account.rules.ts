/** Quy tắc của Sys_Account (≈ method domain của SysAccount .NET) — hàm thuần, không phụ thuộc ORM. */

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export interface PasswordResetState {
  passwordResetTokenHash: string | null;
  passwordResetTokenExpiresAt: Date | null;
}

export function isPasswordResetTokenValid(account: PasswordResetState, tokenHash: string, now: Date): boolean {
  return (
    account.passwordResetTokenHash !== null &&
    account.passwordResetTokenExpiresAt !== null &&
    account.passwordResetTokenExpiresAt.getTime() > now.getTime() &&
    account.passwordResetTokenHash === tokenHash
  );
}

/** Dữ liệu cập nhật khi đặt mật khẩu mới: xóa luôn token reset (≈ SysAccount.SetPasswordHash). */
export function passwordChange(passwordHash: string) {
  return { passwordHash, passwordResetTokenHash: null, passwordResetTokenExpiresAt: null };
}
