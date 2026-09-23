import { GetApiLogDetailQueryHandler } from './queries/get-api-log-detail.query';
import { SearchApiLogsQueryHandler } from './queries/search-api-logs.query';

/** Handler của feature ApiLogs — đăng ký trong ApplicationModule. */
export const ApiLogsFeature = [SearchApiLogsQueryHandler, GetApiLogDetailQueryHandler];
