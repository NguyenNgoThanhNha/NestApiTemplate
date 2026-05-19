import { Column, Entity, PrimaryColumn } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';

@Entity('Template_Sys_User_Activity')
export class SysUserActivity extends BaseEntity {
  @PrimaryColumn({ type: 'uniqueidentifier' })
  id: string;

  @Column({ type: 'uniqueidentifier' })
  userId: string;

  @Column({ type: 'uniqueidentifier' })
  activityId: string;

  @Column({ type: 'bit', default: false })
  c: boolean;

  @Column({ type: 'bit', default: false })
  r: boolean;

  @Column({ type: 'bit', default: false })
  u: boolean;

  @Column({ type: 'bit', default: false })
  d: boolean;
}
