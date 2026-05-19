import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { CurrentUserPayload } from '../../../shared/decorators/current-user.decorator';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('strJwt.key'),
      issuer: config.get<string>('strJwt.issuer'),
      audience: config.get<string>('strJwt.audience'),
      algorithms: ['HS512'],
    });
  }

  validate(payload: Record<string, string>): CurrentUserPayload {
    return {
      userId: payload.Id,
      username: payload.sub ?? payload.UserName ?? '',
      email: payload.email ?? '',
      crewId: payload.crewId,
      deviceId: payload.deviceId,
    };
  }
}
