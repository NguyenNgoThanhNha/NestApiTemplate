import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './services/auth.service';
import { JwtTokenService } from './services/jwt.service';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('strJwt.key'),
        signOptions: {
          issuer: config.get<string>('strJwt.issuer'),
          audience: config.get<string>('strJwt.audience'),
        },
      }),
    }),
  ],
  providers: [AuthService, JwtTokenService, JwtStrategy],
  exports: [AuthService, JwtTokenService, JwtStrategy],
})
export class AuthModule {}
