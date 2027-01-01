import { BadRequestException, Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { ShippingService } from '../application/shipping.service.js';

@Controller('buyer/orders')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class BuyerShippingController {
  constructor(private readonly shipping: ShippingService) {}

  @Get(':id/shipments')
  list(@Param('id', new ParseUUIDPipe({ version: '4' })) orderId: string, @CurrentOrganization() org: OrganizationPrincipal) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.shipping.listForBuyerOrder(orderId, org.id);
  }
}
