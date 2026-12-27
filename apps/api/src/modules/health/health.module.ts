import { Module } from '@nestjs/common';
import { HealthService } from './application/health.service.js';
import { HealthController } from './presentation/http/health.controller.js';

@Module({
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}