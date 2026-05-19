/**
 * Gửi SMS OTP qua API WorldSMS (Brand Name).
 * Tương đương `SmsUtils.SendOTPToPhone` (.NET).
 *
 * @param phoneNo Số điện thoại nhận (định dạng theo gateway)
 * @param otpCode Mã OTP cần gửi
 * @param smsToken Header Authorization (token gateway)
 * @param smsServiceUrl Base URL (vd: https://api-01.worldsms.vn/)
 * @returns `true` nếu API trả `status === 1` hoặc HTTP 200
 */
export async function sendOtpToPhone(
  phoneNo: string,
  otpCode: string,
  smsToken: string,
  smsServiceUrl: string,
): Promise<boolean> {
  const messageVI = `NP Digital: ${otpCode} la ma xac minh Cabin book. Anh/chi khong chia se ma nay voi bat ky ai.`;
  const messageEN = `NP Digital: Your Cabin book Verification Code is ${otpCode}. Don't share it with anyone.`;
  const text = Math.random() > 0.5 ? messageVI : messageEN;

  try {
    const base = smsServiceUrl.endsWith('/') ? smsServiceUrl : `${smsServiceUrl}/`;
    const response = await fetch(new URL('webapi/sendSMS', base).toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(smsToken ? { Authorization: smsToken } : {}),
      },
      body: JSON.stringify({
        from: 'NP Digital',
        to: phoneNo,
        text,
      }),
    });

    if (!response.ok) return false;
    const body = (await response.json()) as { status?: number };
    return body.status === 1 || body.status === undefined;
  } catch {
    return false;
  }
}
