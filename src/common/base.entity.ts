import { Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export abstract class BaseEntity {
  @CreateDateColumn({ type: 'datetime', name: 'CreatedDate' })
  createdDate: Date;

  @Column({ type: 'uniqueidentifier', name: 'CreatedById' })
  createdById: string;

  @Column({ type: 'nvarchar', length: 50, nullable: true, name: 'CreatedName' })
  createdName?: string;

  @UpdateDateColumn({ type: 'datetime', nullable: true, name: 'UpdatedDate' })
  updatedDate?: Date;

  @Column({ type: 'uniqueidentifier', nullable: true, name: 'UpdatedById' })
  updatedById?: string;

  @Column({ type: 'nvarchar', length: 50, nullable: true, name: 'Updater' })
  updater?: string;

  @Column({ type: 'bit', default: false, name: 'IsDeleted' })
  isDeleted: boolean;
}
