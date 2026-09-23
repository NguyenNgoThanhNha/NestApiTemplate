import { Controller, Get, Header, HttpStatus, Res, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { DatabaseHealthCheck } from '../../infrastructure/health/database-health.check';
import { Public } from '../decorators/public.decorator';

/** `GET /health` → text/plain `Healthy` (200) / `Unhealthy` (503) — giống MapHealthChecks của .NET. */
@ApiExcludeController()
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(private readonly database: DatabaseHealthCheck) {}

  @Public()
  @Get()
  @Header('Content-Type', 'text/plain; charset=utf-8')
  @Header('Cache-Control', 'no-store, no-cache')
  async check(@Res({ passthrough: true }) res: Response): Promise<string> {
    const healthy = await this.database.isHealthy();
    res.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return healthy ? 'Healthy' : 'Unhealthy';
  }
}
