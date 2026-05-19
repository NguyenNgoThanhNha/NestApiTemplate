/**
 * Sinh mã OTP số ngẫu nhiên không trùng ký tự trong cùng một mã.
 * Tương đương `Utils.GenerateOneTimeOTP` (.NET).
 *
 * @param length Độ dài mã (mặc định 6)
 */
export function generateOneTimeOtp(length = 6): string {
  const characters = '1234567890';
  let otp = '';
  for (let i = 0; i < length; i++) {
    let character = '';
    do {
      const index = Math.floor(Math.random() * characters.length);
      character = characters[index];
    } while (otp.includes(character));
    otp += character;
  }
  return otp;
}

/** Dữ liệu OTP lưu trong cache khi gửi SMS */
export interface ModelOtp {
  code: string;
  udid: string;
  /** Số lần user đã nhập sai OTP */
  numCheck?: number;
  /** Thời điểm hết hạn OTP */
  expire?: Date;
}
