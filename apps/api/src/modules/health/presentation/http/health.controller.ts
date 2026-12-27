import { Controller, Get } from '@nestjs/common';
import { HealthService } from '../../application/health.service.js';
import { Public } from '../../../auth/application/public.decorator.js';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  getHealth() {
    return this.healthService.getStatus();
  }
}