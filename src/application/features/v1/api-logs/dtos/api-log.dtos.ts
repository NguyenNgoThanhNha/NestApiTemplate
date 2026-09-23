export class ApiLogListItemDto {
  id!: number;
  module!: string;
  traceId!: string;
  ip!: string | null;
  userId!: string | null;
  userName!: string | null;
  method!: string;
  url!: string;
  statusCode!: number;
  durationMs!: number;
  createdDate!: Date;
}

export class ApiLogDetailDto extends ApiLogListItemDto {
  request!: string | null;
  response!: string | null;
  userAgent!: string | null;
}
