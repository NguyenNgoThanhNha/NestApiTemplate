import 'reflect-metadata';
import { Logger } from '@nestjs/common';

// Log của handler (cảnh báo reuse token...) không cần in ra khi chạy test.
Logger.overrideLogger(false);
