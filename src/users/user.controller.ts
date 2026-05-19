import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthService } from '../auth/auth.service';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { getRequestDeviceInfo, toDeviceInfoRequest } from '../common/utils/device-info.util';
import { APIResourceRequest } from '../common/constants/api-resource.constant';
import { LoginByOtpDto, LoginDto, LoginWithMsTokenDto, RefreshTokenDto } from '../auth/dto/login.dto';
import { UsersService } from './users.service';

@ApiTags('user')
@Controller('api/user')
@ApiBearerAuth()
@ApiHeader({ name: APIResourceRequest.X_DEVICE_UDID, required: false })
export class UserController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @Public()
  @Post('login')
  async signIn(@Body() req: LoginDto, @Req() request: Request) {
    const userDevice = getRequestDeviceInfo(request);
    return this.authService.login(req.userName, req.password, userDevice);
  }

  @Public()
  @Post('login-otp')
  async loginByOtp(@Body() req: LoginByOtpDto, @Req() request: Request) {
    const userDevice = getRequestDeviceInfo(request);
    const deviceInfo = toDeviceInfoRequest(userDevice);
    return this.authService.loginByOtp(req, deviceInfo, request.ip ?? '');
  }

  @Public()
  @Post('refresh-access-token')
  async refreshAccessToken(@Body() req: RefreshTokenDto, @Req() request: Request) {
    const userDevice = getRequestDeviceInfo(request);
    const deviceInfo = toDeviceInfoRequest(userDevice);
    return this.authService.getNewTokenByRefreshToken(req, deviceInfo, request.ip ?? '');
  }

  @Public()
  @Get('login-google')
  async googleResponse() {
    return this.authService.getInfoGoogle('');
  }

  @Public()
  @Get('get-redirect-url')
  async getRedirectUrl(@Query('platform') platform: number, @Query('type') type?: number) {
    return this.authService.getRedirectUrl(platform, type);
  }

  @Public()
  @Post('login-microsoft-token')
  async loginWithMsToken(@Body() req: LoginWithMsTokenDto, @Req() request: Request) {
    return this.authService.loginWithMsToken(req.token, request.ip ?? '', req.platform, req.type);
  }

  @Get('get-users')
  async getUsers(
    @CurrentUser() user: CurrentUserPayload,
    @Query('keyword') keyword = '',
    @Query('pageIndex') pageIndex = 1,
    @Query('pageSize') pageSize = 50,
  ) {
    return this.usersService.getList(user.userId, user.username, keyword, +pageIndex, +pageSize);
  }

  @Get('get-detail/:id')
  async getUserDetail(@Param('id') id: string) {
    return this.usersService.getDetail('', '', id);
  }

  @Post('create')
  async createUser() {
    return this.usersService.create();
  }

  @Post('update/:id')
  async updateUser() {
    return this.usersService.update();
  }

  @Delete('delete/:id')
  async deleteUser() {
    return this.usersService.delete();
  }

  @Get('get-info-mine')
  async getInfoMine(@CurrentUser() user: CurrentUserPayload) {
    return this.usersService.getInfoMine(user.userId, user.username);
  }
}
