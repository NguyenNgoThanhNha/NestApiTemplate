import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';

@Entity('Template_Sys_Account')
@Index(['code', 'userName'], { unique: true })
export class SysAccount extends BaseEntity {
  @PrimaryColumn({ type: 'uniqueidentifier' })
  id: string;

  @Column({ type: 'varchar', length: 15 })
  code: string;

  @Column({ type: 'varchar', length: 50 })
  userName: string;

  @Column({ type: 'varchar', length: 50 })
  email: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  phoneNumber?: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  password?: string;

  @Column({ type: 'nvarchar', length: 100, nullable: true })
  firstName?: string;

  @Column({ type: 'nvarchar', length: 100, nullable: true })
  lastName?: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  group?: string;

  @Column({ type: 'varchar', length: 15, nullable: true })
  base?: string;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  note?: string;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  fullNameNoAccent?: string;

  @Column({ type: 'nvarchar', length: 500, nullable: true })
  avatar?: string;

  get fullName(): string {
    return `${this.lastName ?? ''} ${this.firstName ?? ''}`.trim();
  }
}
