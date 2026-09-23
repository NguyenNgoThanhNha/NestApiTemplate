import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { ClsService } from 'nestjs-cls';
import { PinoLogger } from 'nestjs-pino';
import { UnauthorizedException } from '../../application/common/exceptions/app.exceptions';
import { JwtTokenService } from '../../infrastructure/security/jwt-token.service';
import { CLS_USER, type AppClsStore, type RequestUser } from '../../persistence/request-context';
import { IS_PUBLIC_METADATA } from '../decorators/public.decorator';
import '../http/express-request';

/**
 * Guard toàn cục (≈ UseAuthentication + [Authorize] mặc định): mọi endpoint cần Bearer JWT hợp lệ
 * trừ khi có `@Public()`. Gán định danh vào `req.user` + CLS (audit, ICurrentUser) + log context.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtTokenService,
    private readonly cls: ClsService<AppClsStore>,
    private readonly logger: PinoLogger,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const req = context.switchToHttp().getRequest<Request>();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);

    const token = this.extractToken(req);
    const user = token ? this.tryVerify(token) : undefined;
    if (user) this.attach(req, user);
    if (isPublic || user) return true;

    context.switchToHttp().getResponse<Response>().setHeader('WWW-Authenticate', 'Bearer');
    throw new UnauthorizedException();
  }

  private extractToken(req: Request): string | undefined {
    const [scheme, value] = (req.headers.authorization ?? '').split(' ');
    return scheme?.toLowerCase() === 'bearer' && value ? value : undefined;
  }

  private tryVerify(token: string): RequestUser | undefined {
    try {
      const claims = this.jwt.verify(token);
      return claims.sub ? { id: claims.sub.toLowerCase(), email: claims.email, name: claims.name } : undefined;
    } catch {
      return undefined; // token sai / hết hạn → coi như chưa đăng nhập (401 nếu endpoint không public)
    }
  }

  private attach(req: Request, user: RequestUser): void {
    req.user = user;
    if (this.cls.isActive()) this.cls.set(CLS_USER, user);
    try {
      this.logger.assign({ userId: user.id });
    } catch {
      // ngoài request context của pino (vd. test) — bỏ qua
    }
  }
}
