import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BlobServiceClient } from '@azure/storage-blob';
import { randomUUID } from 'crypto';
import { AppException } from '../../../shared/exceptions/app.exception';
import { createResponseModel } from '../../../shared/utils/response.util';

/** Đuôi file được phép upload */
const EXTENSION_WHITELIST = ['.png', '.jpg', '.jpeg', '.gif', '.pdf', '.doc', '.docx', '.xlsx'];
/** Giới hạn 5MB mỗi file — giống .NET FileService */
const MAX_SIZE = 5 * 1024 * 1024;

/**
 * Upload file lên Azure Blob Storage — migrate từ `FileService` (.NET).
 */
@Injectable()
export class FileService {
  constructor(private readonly config: ConfigService) {}

  /**
   * Upload nhiều file (`POST /api/file/upload-files`).
   *
   * - Kiểm tra kích thước ≤ 5MB và đuôi file trong whitelist.
   * - Lưu theo path: `{rootFolder}/uploads/{yyyy}/{MM}/{dd}/{uuid}{ext}`
   *
   * @param files Mảng file từ `multer` (memory storage)
   * @returns Danh sách `AzureBlobUploadFilesResponse` trong `BaseResponse.Data`
   */
  async uploadFiles(files: Express.Multer.File[], _currentUserId: string) {
    const connection = this.config.get<string>('appSettings.azureBlobConnection');
    const containerName = this.config.get<string>('appSettings.azureBlobContainerName');
    const rootFolder = this.config.get<string>('appSettings.azureBlobRootFolder') ?? 'uploads';

    if (!connection || !containerName) {
      throw new AppException('Azure Blob storage is not configured');
    }

    const responses: Array<{
      fileName: string;
      fileNameOnStorage: string;
      downloadPath: string;
      absolutePath: string;
    }> = [];

    const container = BlobServiceClient.fromConnectionString(connection).getContainerClient(
      containerName,
    );
    await container.createIfNotExists();

    for (const file of files) {
      if (!file?.buffer?.length) continue;
      if (file.size > MAX_SIZE) {
        throw new AppException(
          `Tệp "${file.originalname}" vượt quá dung lượng cho phép (tối đa 5MB).`,
        );
      }

      const ext = (file.originalname.match(/\.[^.]+$/)?.[0] ?? '').toLowerCase();
      if (!EXTENSION_WHITELIST.includes(ext)) {
        throw new AppException(`File type ${ext} is not allowed`);
      }

      const now = new Date();
      const saveFileName = `${randomUUID()}${ext}`;
      const blobPath = `${rootFolder}/uploads/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}/${saveFileName}`;
      const blockBlob = container.getBlockBlobClient(blobPath);
      await blockBlob.uploadData(file.buffer);

      responses.push({
        fileName: file.originalname,
        fileNameOnStorage: saveFileName,
        downloadPath: blobPath,
        absolutePath: blockBlob.url,
      });
    }

    return createResponseModel(responses, responses.length);
  }
}
