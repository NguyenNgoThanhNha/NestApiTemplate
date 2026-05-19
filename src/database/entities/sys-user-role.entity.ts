import { Column, Entity, PrimaryColumn } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';

@Entity('Template_Sys_UserRole')
export class SysUserRole extends BaseEntity {
  @PrimaryColumn({ type: 'uniqueidentifier' })
  id: string;

  @Column({ type: 'uniqueidentifier' })
  userId: string;

  @Column({ type: 'uniqueidentifier' })
  roleId: string;
}
