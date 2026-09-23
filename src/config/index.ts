export * from './api-logging.config';
export * from './app.config';
export * from './database.config';
export * from './jwt.config';
export * from './security.config';

import { apiLoggingConfig } from './api-logging.config';
import { appConfig } from './app.config';
import { databaseConfig } from './database.config';
import { jwtConfig } from './jwt.config';
import { securityConfig } from './security.config';

export const ALL_CONFIGS = [appConfig, databaseConfig, jwtConfig, apiLoggingConfig, securityConfig];
