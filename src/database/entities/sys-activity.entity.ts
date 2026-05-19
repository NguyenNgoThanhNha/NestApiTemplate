import { Column, Entity, PrimaryColumn } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';

@Entity('Template_Sys_Activity')
export class SysActivity extends BaseEntity {
  @PrimaryColumn({ type: 'uniqueidentifier' })
  id: string;

  @Column({ type: 'varchar', length: 15 })
  code: string;

  @Column({ type: 'nvarchar', length: 255 })
  name: string;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  description?: string;

  @Column({ type: 'nvarchar', length: 50, nullable: true })
  applicationName?: string;
}
