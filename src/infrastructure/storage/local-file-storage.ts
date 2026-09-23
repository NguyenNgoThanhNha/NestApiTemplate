import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { IFileStorage } from '../../application/common/interfaces/services.interface';
import { envString } from '../../config/env';

/** Lưu file trên đĩa (FILE_STORAGE_ROOT). Thay bằng Azure Blob / S3 = viết implementation IFileStorage khác. */
@Injectable()
export class LocalFileStorage extends IFileStorage {
  private readonly root = resolve(envString('FILE_STORAGE_ROOT', 'App_Data/uploads'));

  async save(content: Buffer, fileName: string, folder: string): Promise<string> {
    const relative = join(folder, `${randomUUID().replace(/-/g, '')}${extname(fileName)}`).replace(/\\/g, '/');
    const fullPath = this.resolveSafe(relative);
    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, content);
    return relative;
  }

  async openRead(storagePath: string): Promise<Buffer> {
    return readFile(this.resolveSafe(storagePath));
  }

  /** Chặn path traversal (../). */
  private resolveSafe(relative: string): string {
    const full = resolve(this.root, relative);
    if (full !== this.root && !full.startsWith(this.root + sep)) throw new Error('Đường dẫn file không hợp lệ.');
    return full;
  }
}
