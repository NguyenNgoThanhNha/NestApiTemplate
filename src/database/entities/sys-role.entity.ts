import { Column, Entity, PrimaryColumn } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';

@Entity('Template_Sys_SysRole')
export class SysRole extends BaseEntity {
  @PrimaryColumn({ type: 'uniqueidentifier' })
  id: string;

  @Column({ type: 'nvarchar', length: 255 })
  name: string;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  description?: string;
}
