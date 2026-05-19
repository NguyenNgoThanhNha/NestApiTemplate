import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cache } from 'cache-manager';
import { randomUUID } from 'crypto';
import { UnitOfWork } from '../../../infrastructure/persistence/unit-of-work/unit-of-work.service';
import { CacheKey, CacheTimeMs } from '../../../shared/constants/cache.constant';
import { AppException, KeyNotFoundException } from '../../../shared/exceptions/app.exception';
import { StatusMessage } from '../../../shared/models/base-response.model';
import { LoginByOtpRequest, RefreshTokenRequest } from '../../../shared/request-model/common/login.request';
import {
  InfoGoogleResponse,
  LoginResponse,
  MicrosoftTokenResponse,
} from '../../../shared/response-model/common/login.response';
import { DeviceInfoRequest, UserDeviceRequest } from '../../../shared/utils/device-info.util';
import { decodeMicrosoftAccessToken } from '../../../shared/utils/microsoft-token.util';
import { generateOneTimeOtp, ModelOtp } from '../../../shared/utils/otp.util';
import { sendOtpToPhone } from '../../../shared/utils/sms.util';
import { createResponseModel } from '../../../shared/utils/response.util';
import { JwtTokenService } from './jwt.service';

/** Hậu tố email nội bộ khi user đăng nhập bằng username (không gõ domain) */
const DOMAIN_NAME = '@vietnamairlines.com';

/**
 * Dịch vụ xác thực — migrate từ `Infrastructure.Implements.Account.AuthService` (.NET).
 *
 * Hỗ trợ: đăng nhập email/username, OTP SMS, refresh token, Microsoft OAuth, Google OAuth.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly jwtTokenService: JwtTokenService,
    private readonly config: ConfigService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  /**
   * Đăng nhập chính (`POST /api/user/login`).
   *
   * Luồng:
   * 1. Tìm tài khoản theo email `{userName}@vietnamairlines.com` HOẶC số điện thoại.
   * 2. Nếu là email → (production) xác thực mật khẩu, tạo JWT + refresh, lưu/cập nhật thiết bị.
   * 3. Nếu là SĐT → gửi OTP qua SMS (client gọi tiếp `login-otp` sau khi nhận mã).
   *
   * @param userName Username hoặc số điện thoại (không kèm domain)
   * @param password Mật khẩu (email login); có thể bỏ qua ở môi trường dev
   * @param userDevice Thông tin thiết bị từ header (`X_DEVICE_UDID`, ...)
   */
  async login(userName: string, password: string | undefined, userDevice: UserDeviceRequest) {
    const email = `${userName}${DOMAIN_NAME}`;
    const account = await this.uow.sysAccount.findFirst({
      where: {
        isDeleted: false,
        OR: [{ email }, { phoneNumber: userName }],
      },
    });

    if (!account) {
      throw new AppException('Tên tài khoản hoặc mật khẩu bị lỗi!');
    }

    const fullName = `${account.lastName ?? ''} ${account.firstName ?? ''}`.trim();

    if (this.isEmail(email)) {
      if (process.env.NODE_ENV === 'production' && password) {
        const authenticated = await this.authenticateEmailStub(userName, password);
        if (!authenticated) {
          throw new AppException('Tên tài khoản hoặc mật khẩu bị lỗi!');
        }
      }

      const refreshToken = this.jwtTokenService.generateRefreshToken(
        account.id,
        fullName,
        account.userName,
        userDevice.deviceUUID,
        '',
      );

      await this.checkDevice(account.id, refreshToken, {
        udid: userDevice.deviceUUID,
        deviceName: userDevice.deviceName,
        osName: userDevice.deviceOS,
        osVersion: userDevice.devicePlatform,
      });

      const loginResponse = new LoginResponse();
      loginResponse.userId = account.id;
      loginResponse.setToken(
        this.jwtTokenService.generateToken(
          account.id,
          fullName,
          userDevice.deviceUUID,
          account.userName,
        ),
      );
      loginResponse.setRefreshToken(refreshToken.token);

      return createResponseModel(loginResponse.toJSON());
    }

    if (this.isPhone(userName)) {
      const sent = await this.sendOtpLoginToPhoneAsync(
        { userPhone: userName },
        { udid: userDevice.deviceUUID ?? '' },
      );
      return createResponseModel(sent);
    }

    throw new AppException('Tên tài khoản hoặc mật khẩu bị lỗi!');
  }

  /**
   * Gửi mã OTP tới số điện thoại qua SMS gateway (WorldSMS).
   *
   * - Giới hạn 3 SMS/ngày/số (cache `BlackListSms`).
   * - Lưu OTP + UDID vào cache 5 phút (key = số điện thoại).
   *
   * @returns `true` nếu gateway báo gửi thành công
   */
  async sendOtpLoginToPhoneAsync(
    model: { userPhone: string },
    deviceInfo: DeviceInfoRequest,
  ): Promise<boolean> {
    if (!this.isPhone(model.userPhone)) {
      throw new AppException('Phone is wrong!');
    }

    const otpCode = generateOneTimeOtp();
    const modelOtp: ModelOtp = {
      code: otpCode,
      udid: deviceInfo.udid,
      numCheck: 0,
      expire: new Date(Date.now() + CacheTimeMs.Otp),
    };

    const appSettings = this.config.get<{ smsToken: string; smsServiceUrl: string }>('appSettings');
    const list = (await this.cache.get<Record<string, number>>(CacheKey.BlackListSms)) ?? {};
    const numSent = list[model.userPhone] ?? 0;
    if (numSent >= 3) {
      throw new AppException('Too many sms sent, please try again in 24 hours!');
    }

    const res = await sendOtpToPhone(
      model.userPhone,
      otpCode,
      appSettings?.smsToken ?? '',
      appSettings?.smsServiceUrl ?? '',
    );

    if (res) {
      list[model.userPhone] = numSent + 1;
      await this.cache.set(CacheKey.BlackListSms, list, CacheTimeMs.blackListTtl());
    }

    await this.cache.set(model.userPhone, modelOtp, CacheTimeMs.Otp);
    return res;
  }

  /**
   * Xác thực OTP và cấp JWT (`POST /api/user/login-otp`).
   *
   * Production: đọc OTP từ cache, kiểm tra hết hạn, số lần nhập, khớp UDID.
   * Dev: chấp nhận OTP cố định `89` + `yy` + `MM` (giống .NET DEBUG).
   */
  async loginByOtp(req: LoginByOtpRequest, deviceInfo: DeviceInfoRequest, ipAddress: string) {
    const user = await this.uow.sysAccount.findFirst({
      where: { phoneNumber: req.userPhone, isDeleted: false },
    });
    if (!user) {
      throw new AppException('Phone is not found or not register!');
    }

    const isDebug = process.env.NODE_ENV !== 'production';
    if (!isDebug) {
      const otpSaved = await this.cache.get<ModelOtp>(req.userPhone);
      if (!otpSaved) {
        throw new AppException('Phone is wrong or OTP was expired, please re-enter the OTP');
      }
      otpSaved.numCheck = (otpSaved.numCheck ?? 0) + 1;
      if (otpSaved.numCheck > 3) {
        throw new AppException('OTP has been entered too many times, please re-enter the OTP');
      }
      if (otpSaved.expire && otpSaved.expire < new Date()) {
        throw new AppException('OTP was expired, please re-enter the OTP');
      }
      if (otpSaved.code !== req.otp) {
        throw new AppException('OTP is wrong!');
      }
      if (otpSaved.udid !== deviceInfo.udid) {
        throw new AppException('Device is wrong!');
      }
    } else {
      const otpDefault = `89${new Date().toISOString().slice(2, 4)}${String(new Date().getMonth() + 1).padStart(2, '0')}`;
      if (req.otp !== otpDefault) {
        throw new AppException('OTP is wrong!');
      }
    }

    const fullName = `${user.lastName ?? ''} ${user.firstName ?? ''}`.trim();
    const refreshToken = this.jwtTokenService.generateRefreshToken(
      user.id,
      fullName,
      user.userName,
      deviceInfo.udid,
      ipAddress,
    );

    await this.checkDevice(user.id, refreshToken, deviceInfo);

    const res = new LoginResponse();
    res.userId = user.id;
    res.setToken(this.jwtTokenService.generateToken(user.id, fullName, deviceInfo.udid, user.userName));
    res.setRefreshToken(refreshToken.token);
    return res.toJSON();
  }

  /**
   * Làm mới access token bằng refresh token (`POST /api/user/refresh-access-token`).
   *
   * Kiểm tra: token tồn tại, chưa hết hạn, chưa revoke, IP khớp lúc tạo (nếu có).
   * Sau đó rotate refresh token mới và trả access + refresh mới.
   */
  async getNewTokenByRefreshToken(
    model: RefreshTokenRequest,
    deviceInfo: DeviceInfoRequest,
    ipAddress: string,
  ) {
    const device = await this.uow.sysDevice.findFirst({
      where: { refreshToken: model.refreshToken, udid: deviceInfo.udid },
    });
    if (!device) {
      throw new KeyNotFoundException(StatusMessage.DataNotFound);
    }

    const account = await this.uow.sysAccount.findFirst({
      where: { id: device.userId, isDeleted: false },
    });
    if (!account) {
      throw new KeyNotFoundException(StatusMessage.DataNotFound);
    }

    if (
      device.rfTokenExpiryTime <= new Date() ||
      device.rfTokenRevokedTime ||
      device.rfTokenRevokedByIp ||
      (device.rfTokenCreatedByIp && device.rfTokenCreatedByIp !== ipAddress)
    ) {
      throw new AppException(StatusMessage.DataInputInvalid);
    }

    const fullName = `${account.lastName ?? ''} ${account.firstName ?? ''}`.trim();
    const newRefresh = this.jwtTokenService.generateRefreshToken(
      account.id,
      fullName,
      account.userName,
      deviceInfo.udid,
      ipAddress,
    );

    await this.uow.sysDevice.update({
      where: { id: device.id },
      data: {
        refreshToken: newRefresh.token,
        rfTokenCreateTime: newRefresh.createTime,
        rfTokenExpiryTime: newRefresh.expires,
        rfTokenCreatedByIp: newRefresh.createdByIp,
        rfTokenRevokedTime: null,
        rfTokenRevokedByIp: null,
      },
    });
    await this.uow.saveChangesAsync();

    const res = new LoginResponse();
    res.userId = account.id;
    res.setToken(
      this.jwtTokenService.generateToken(account.id, fullName, deviceInfo.udid, account.userName),
    );
    res.setRefreshToken(newRefresh.token);
    return res.toJSON();
  }

  /**
   * Tạo URL đăng nhập Microsoft (`GET /api/user/get-redirect-url`).
   *
   * @param platform `0` = Web, `1` = Mobile (bắt buộc kèm `type`)
   * @param type Mobile: `0` Android, `1` iOS
   */
  async getRedirectUrl(platform: number, type?: number) {
    if (platform === 1 && type == null) {
      throw new AppException('Type must be specified for mobile platform');
    }

    const graph = this.config.get<{
      redirectUri: string;
      mobileRedirectUri: { android: string; ios: string };
      clientId: string;
      tenantId: string;
      scope: string;
    }>('microsoftGraph');

    let redirectUri = graph?.redirectUri ?? '';
    if (platform === 1 && type === 0) redirectUri = graph?.mobileRedirectUri?.android ?? redirectUri;
    if (platform === 1 && type === 1) redirectUri = graph?.mobileRedirectUri?.ios ?? redirectUri;

    const state = randomUUID();
    const loginUrl =
      `https://login.microsoftonline.com/${graph?.tenantId}/oauth2/v2.0/authorize` +
      `?client_id=${graph?.clientId}` +
      `&response_type=code` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_mode=query` +
      `&scope=${encodeURIComponent(graph?.scope ?? '')}` +
      `&state=${state}`;

    return createResponseModel({ url: loginUrl });
  }

  /**
   * Đổi authorization `code` từ Microsoft lấy JWT hệ thống (`POST /api/user/login-microsoft-token`).
   *
   * Bước 1: POST token endpoint Microsoft → `access_token`
   * Bước 2: Decode JWT Microsoft lấy email
   * Bước 3: Tìm `SysAccount` theo email, cấp token ứng dụng
   */
  async loginWithMsToken(code: string, ipAddress: string, platform = 0, type?: number) {
    if (platform === 1 && type == null) {
      throw new AppException('Type must be specified for mobile platform');
    }

    const graph = this.config.get<{
      redirectUri: string;
      mobileRedirectUri: { android: string; ios: string };
      clientId: string;
      tenantId: string;
      clientSecret: string;
      scope: string;
    }>('microsoftGraph');

    let redirectUri = graph?.redirectUri ?? '';
    if (platform === 1 && type === 0) redirectUri = graph?.mobileRedirectUri?.android ?? redirectUri;
    if (platform === 1 && type === 1) redirectUri = graph?.mobileRedirectUri?.ios ?? redirectUri;

    const tokenResponse = await fetch(
      `https://login.microsoftonline.com/${graph?.tenantId}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: graph?.clientId ?? '',
          client_secret: graph?.clientSecret ?? '',
          code,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          scope: graph?.scope ?? '',
        }),
      },
    );

    if (!tokenResponse.ok) {
      const errorContent = await tokenResponse.text();
      throw new AppException(`Không thể lấy access token từ Microsoft: ${errorContent}`);
    }

    const tokenData = (await tokenResponse.json()) as MicrosoftTokenResponse;
    if (!tokenData.access_token) {
      throw new AppException('Access token không hợp lệ');
    }

    const userInfo = decodeMicrosoftAccessToken(tokenData.access_token);
    const email = userInfo.email?.toLowerCase() ?? '';
    const user = await this.uow.sysAccount.findFirst({
      where: { isDeleted: false, email: { equals: email } },
    });

    if (!user) {
      throw new AppException('U are not allow to access this route');
    }

    const fullName = `${user.lastName ?? ''} ${user.firstName ?? ''}`.trim();
    const refreshToken = this.jwtTokenService.generateRefreshToken(
      user.id,
      fullName,
      user.userName,
      ipAddress,
      ipAddress,
    );

    const res = new LoginResponse();
    res.userId = user.id;
    res.setToken(
      this.jwtTokenService.generateToken(user.id, fullName, ipAddress, user.userName),
    );
    res.setRefreshToken(refreshToken.token);
    return res.toJSON();
  }

  /**
   * Đăng nhập Google — dùng `access_token` gọi Google userinfo API.
   * Chỉ cho phép email đã có trong `SysAccount`.
   */
  async getInfoGoogle(accessToken: string) {
    const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) {
      throw new AppException('Google authentication failed');
    }

    const info = (await response.json()) as InfoGoogleResponse;
    const userExist = await this.uow.sysAccount.findFirst({
      where: { email: info.email, isDeleted: false },
    });

    if (!userExist) {
      throw new AppException('Tài khoản chưa tồn tại trong hệ thống, vui lòng liên hệ admin!');
    }

    const fullName = `${userExist.lastName ?? ''} ${userExist.firstName ?? ''}`.trim();
    const emptyDevice = randomUUID();
    const refreshToken = this.jwtTokenService.generateRefreshToken(
      userExist.id,
      fullName,
      userExist.userName,
      emptyDevice,
      '',
    );

    const retUser = new LoginResponse();
    retUser.userId = userExist.id;
    retUser.setToken(
      this.jwtTokenService.generateToken(userExist.id, fullName, emptyDevice, userExist.userName),
    );
    retUser.setRefreshToken(refreshToken.token);

    return createResponseModel(retUser.toJSON());
  }

  /**
   * Đồng bộ thiết bị đăng nhập vào `SysDevice` (refresh token, UDID).
   * Nếu chưa có bản ghi (userId + udid) → tạo mới; ngược lại → cập nhật token và kích hoạt lại.
   */
  private async checkDevice(
    userId: string,
    refreshToken: { token: string; createTime: Date; expires: Date; createdByIp: string },
    deviceInfo: DeviceInfoRequest,
  ) {
    const existing = await this.uow.sysDevice.findFirst({
      where: { userId, udid: deviceInfo.udid, isActive: true },
    });

    if (!existing) {
      await this.uow.sysDevice.create({
        data: {
          id: randomUUID(),
          userId,
          udid: deviceInfo.udid,
          deviceName: deviceInfo.deviceName,
          osName: deviceInfo.osName,
          osVersion: deviceInfo.osVersion,
          deviceType: deviceInfo.deviceType ?? undefined,
          deviceDescription: deviceInfo.deviceDescription ?? undefined,
          isActive: true,
          refreshToken: refreshToken.token,
          rfTokenCreateTime: refreshToken.createTime,
          rfTokenExpiryTime: refreshToken.expires,
          rfTokenCreatedByIp: refreshToken.createdByIp,
          createdDate: new Date(),
          createdById: userId,
          isDeleted: false,
        },
      });
    } else {
      await this.uow.sysDevice.update({
        where: { id: existing.id },
        data: {
          userId,
          isActive: true,
          isDeleted: false,
          refreshToken: refreshToken.token,
          rfTokenCreateTime: refreshToken.createTime,
          rfTokenExpiryTime: refreshToken.expires,
          rfTokenCreatedByIp: refreshToken.createdByIp,
          rfTokenRevokedTime: null,
          rfTokenRevokedByIp: null,
          updatedDate: new Date(),
          updatedById: userId,
        },
      });
    }
    await this.uow.saveChangesAsync();
  }

  /**
   * Xác thực email/password qua Exchange — .NET dùng EWS.
   * Hiện là stub (luôn true); production cần tích hợp LDAP/EWS thật.
   */
  private async authenticateEmailStub(_userName: string, _password: string): Promise<boolean> {
    return true;
  }

  /** Kiểm tra chuỗi có dạng email hợp lệ */
  private isEmail(value: string): boolean {
    return /^([\w.-]+)@([\w-]+)((\.(\w){2,3})+)$/.test(value);
  }

  /** Kiểm tra SĐT Việt Nam hoặc định dạng quốc tế 10 số */
  private isPhone(value: string): boolean {
    return /^(\+84|84|0)(3|5|7|8|9|1[2|6|8|9])[0-9]{8}$/.test(value) || /^(\+\d{1,3}[- ]?)?\d{10}$/.test(value);
  }
}
