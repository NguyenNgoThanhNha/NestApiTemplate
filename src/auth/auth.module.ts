import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysAccount } from '../database/entities/sys-account.entity';
import { SysDevice } from '../database/entities/sys-device.entity';
import { AuthService } from './auth.service';
import { JwtTokenService } from './jwt.service';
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
    TypeOrmModule.forFeature([SysAccount, SysDevice]),
  ],
  providers: [AuthService, JwtTokenService, JwtStrategy],
  exports: [AuthService, JwtTokenService, JwtStrategy],
})
export class AuthModule {}
