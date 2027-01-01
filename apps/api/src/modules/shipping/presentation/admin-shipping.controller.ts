import { Controller, Get, UseGuards } from '@nestjs/common';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { PlatformPermissionsGuard } from '../../admin/security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../../admin/security/platform-permissions.decorator.js';
import { ShippingService } from '../application/shipping.service.js';

@Controller('admin/shipments')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard)
export class AdminShippingController {
  constructor(private readonly shipping: ShippingService) {}
  @Get()
  @RequirePlatformPermissions('admin:access')
  list() { return this.shipping.listForAdmin(); }
}

