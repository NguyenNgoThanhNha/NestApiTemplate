import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';

@Entity('Template_Sys_Device')
@Index(['userId', 'udid'], { unique: true })
export class SysDevice extends BaseEntity {
  @PrimaryColumn({ type: 'uniqueidentifier' })
  id: string;

  @Column({ type: 'uniqueidentifier' })
  userId: string;

  @Column({ type: 'varchar', length: 50 })
  udid: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  osVersion?: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  osName?: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  deviceType?: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  deviceName?: string;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  deviceDescription?: string;

  @Column({ type: 'bit', default: false })
  isActive: boolean;

  @Column({ type: 'varchar', length: 1000 })
  refreshToken: string;

  @Column({ type: 'datetime' })
  rfTokenCreateTime: Date;

  @Column({ type: 'datetime' })
  rfTokenExpiryTime: Date;

  @Column({ type: 'datetime', nullable: true })
  rfTokenRevokedTime?: Date;

  @Column({ type: 'varchar', length: 50 })
  rfTokenCreatedByIp: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  rfTokenRevokedByIp?: string;
}
