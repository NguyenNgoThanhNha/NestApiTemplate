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
import { AuthService } from '../../auth/services/auth.service';
import {
  LoginByOtpDto,
  LoginDto,
  LoginWithMsTokenDto,
  RefreshTokenDto,
} from '../../auth/dto/login.dto';
import { Public } from '../../../shared/decorators/public.decorator';
import { CurrentUser, CurrentUserPayload } from '../../../shared/decorators/current-user.decorator';
import { APIResourceRequest } from '../../../shared/constants/api-resource.constant';
import { SysAccountRequest } from '../../../shared/request-model/permission-management/sys-account.request';
import { getRequestDeviceInfo, toDeviceInfoRequest } from '../../../shared/utils/device-info.util';
import { UsersService } from '../services/users.service';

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
  signIn(@Body() req: LoginDto, @Req() request: Request) {
    const userDevice = getRequestDeviceInfo(request);
    return this.authService.login(req.userName, req.password, userDevice);
  }

  @Public()
  @Post('login-otp')
  loginByOtp(@Body() req: LoginByOtpDto, @Req() request: Request) {
    const userDevice = getRequestDeviceInfo(request);
    return this.authService.loginByOtp(req, toDeviceInfoRequest(userDevice), request.ip ?? '');
  }

  @Public()
  @Post('refresh-access-token')
  refreshAccessToken(@Body() req: RefreshTokenDto, @Req() request: Request) {
    const userDevice = getRequestDeviceInfo(request);
    return this.authService.getNewTokenByRefreshToken(
      req,
      toDeviceInfoRequest(userDevice),
      request.ip ?? '',
    );
  }

  @Public()
  @Get('login-google')
  googleResponse(@Query('access_token') accessToken?: string) {
    return this.authService.getInfoGoogle(accessToken ?? '');
  }

  @Public()
  @Get('get-redirect-url')
  getRedirectUrl(@Query('platform') platform: number, @Query('type') type?: number) {
    return this.authService.getRedirectUrl(+platform, type != null ? +type : undefined);
  }

  @Public()
  @Post('login-microsoft-token')
  loginWithMsToken(@Body() req: LoginWithMsTokenDto, @Req() request: Request) {
    return this.authService.loginWithMsToken(
      req.token,
      request.ip ?? '',
      req.platform,
      req.type,
    );
  }

  @Get('get-users')
  getUsers(
    @CurrentUser() user: CurrentUserPayload,
    @Query('keyword') keyword = '',
    @Query('pageIndex') pageIndex = 1,
    @Query('pageSize') pageSize = 50,
  ) {
    return this.usersService.getList(user.userId, user.username, keyword, +pageIndex, +pageSize);
  }

  @Get('get-detail/:id')
  getUserDetail(@Param('id') id: string) {
    return this.usersService.getDetail('', '', id);
  }

  @Post('create')
  createUser(@CurrentUser() user: CurrentUserPayload, @Body() req: SysAccountRequest) {
    return this.usersService.create(user.userId, user.username, req);
  }

  @Post('update/:id')
  updateUser(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() req: SysAccountRequest,
  ) {
    return this.usersService.update(user.userId, user.username, id, req);
  }

  @Delete('delete/:id')
  deleteUser(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.usersService.delete(user.userId, user.username, id);
  }

  @Get('get-info-mine')
  getInfoMine(@CurrentUser() user: CurrentUserPayload) {
    return this.usersService.getInfoMine(user.userId, user.username);
  }
}
