import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { BaseResponse } from '../models/base-response.model';
import { createResponseModel } from '../utils/response.util';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<BaseResponse<unknown>> {
    return next.handle().pipe(
      map((data) => {
        if (data && typeof data === 'object' && 'StatusCode' in data && 'Data' in data) {
          return data as BaseResponse<unknown>;
        }
        if (data && typeof data === 'object' && 'data' in data && 'totalRecord' in data) {
          return createResponseModel(
            (data as { data: unknown }).data,
            (data as { totalRecord: number }).totalRecord,
          );
        }
        return createResponseModel(data);
      }),
    );
  }
}
