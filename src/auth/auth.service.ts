import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { SysAccount } from '../database/entities/sys-account.entity';
import { SysDevice } from '../database/entities/sys-device.entity';
import { AppException, KeyNotFoundException } from '../common/exceptions/app.exception';
import { createResponseModel } from '../common/response.util';
import { StatusMessage } from '../common/base-response';
import { DeviceInfoRequest, UserDeviceRequest } from '../common/utils/device-info.util';
import { JwtTokenService } from './jwt.service';
import { LoginByOtpDto, RefreshTokenDto } from './dto/login.dto';

const DOMAIN_NAME = '@vietnamairlines.com';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(SysAccount) private readonly accountRepo: Repository<SysAccount>,
    @InjectRepository(SysDevice) private readonly deviceRepo: Repository<SysDevice>,
    private readonly jwtTokenService: JwtTokenService,
    private readonly config: ConfigService,
  ) {}

  async login(userName: string, password: string | undefined, userDevice: UserDeviceRequest) {
    const email = `${userName}${DOMAIN_NAME}`;
    const account = await this.accountRepo
      .createQueryBuilder('a')
      .where('a.isDeleted = :deleted', { deleted: false })
      .andWhere('(a.email = :email OR a.phoneNumber = :userName)', { email, userName })
      .getOne();

    if (!account) {
      throw new AppException('Tên tài khoản hoặc mật khẩu bị lỗi!');
    }

    if (this.isEmail(email)) {
      // DEBUG: skip Exchange auth like .NET #if DEBUG
      const refreshToken = this.jwtTokenService.generateRefreshToken(
        account.id,
        account.fullName,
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

      const accessToken = this.jwtTokenService.generateToken(
        account.id,
        account.fullName,
        userDevice.deviceUUID,
        account.userName,
      );

      return createResponseModel({
        userId: account.id,
        accessToken,
        refreshToken: refreshToken.token,
      });
    }

    if (this.isPhone(userName)) {
      return createResponseModel(true);
    }

    throw new AppException('Tên tài khoản hoặc mật khẩu bị lỗi!');
  }

  async loginByOtp(_req: LoginByOtpDto, _device: DeviceInfoRequest, _ip: string) {
    throw new AppException('OTP login not implemented in template');
  }

  async getNewTokenByRefreshToken(
    model: RefreshTokenDto,
    deviceInfo: DeviceInfoRequest,
    ipAddress: string,
  ) {
    const device = await this.deviceRepo.findOne({
      where: { refreshToken: model.refreshToken, udid: deviceInfo.udid },
    });
    if (!device) {
      throw new KeyNotFoundException(StatusMessage.DataNotFound);
    }

    const account = await this.accountRepo.findOne({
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

    const newRefresh = this.jwtTokenService.generateRefreshToken(
      account.id,
      account.fullName,
      account.userName,
      deviceInfo.udid,
      ipAddress,
    );

    device.refreshToken = newRefresh.token;
    device.rfTokenCreateTime = newRefresh.createTime;
    device.rfTokenExpiryTime = newRefresh.expires;
    device.rfTokenCreatedByIp = newRefresh.createdByIp;
    device.rfTokenRevokedTime = undefined;
    device.rfTokenRevokedByIp = undefined;
    await this.deviceRepo.save(device);

    return {
      userId: account.id,
      accessToken: this.jwtTokenService.generateToken(
        account.id,
        account.fullName,
        deviceInfo.udid,
        account.userName,
      ),
      refreshToken: newRefresh.token,
    };
  }

  async getRedirectUrl(platform: number, type?: number) {
    const graph = this.config.get('microsoftGraph');
    return createResponseModel({ redirectUri: graph?.redirectUri, platform, type });
  }

  async loginWithMsToken(_token: string, _ip: string, _platform: number, _type?: number) {
    throw new AppException('Microsoft token login requires Microsoft Graph integration');
  }

  async getInfoGoogle(_accessToken: string) {
    throw new AppException('Google login requires OAuth integration');
  }

  private async checkDevice(
    userId: string,
    refreshToken: { token: string; createTime: Date; expires: Date; createdByIp: string },
    deviceInfo: DeviceInfoRequest,
  ) {
    let device = await this.deviceRepo.findOne({
      where: { userId, udid: deviceInfo.udid },
    });

    if (!device) {
      device = this.deviceRepo.create({
        id: uuidv4(),
        userId,
        udid: deviceInfo.udid,
        deviceName: deviceInfo.deviceName,
        osName: deviceInfo.osName,
        osVersion: deviceInfo.osVersion,
        isActive: true,
        refreshToken: refreshToken.token,
        rfTokenCreateTime: refreshToken.createTime,
        rfTokenExpiryTime: refreshToken.expires,
        rfTokenCreatedByIp: refreshToken.createdByIp,
        createdDate: new Date(),
        createdById: userId,
        isDeleted: false,
      });
    } else {
      device.isActive = true;
      device.refreshToken = refreshToken.token;
      device.rfTokenCreateTime = refreshToken.createTime;
      device.rfTokenExpiryTime = refreshToken.expires;
      device.rfTokenCreatedByIp = refreshToken.createdByIp;
    }

    await this.deviceRepo.save(device);
  }

  private isEmail(value: string): boolean {
    return /^([\w.-]+)@([\w-]+)((\.(\w){2,3})+)$/.test(value);
  }

  private isPhone(value: string): boolean {
    return /^(\+\d{1,3}[- ]?)?\d{10}$/.test(value);
  }
}
