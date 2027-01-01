import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { ShippingService } from '../application/shipping.service.js';

@Controller('seller/shipments')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class SellerShippingController {
  constructor(private readonly shipping: ShippingService) {}

  @Get()
  list(@CurrentOrganization() org: OrganizationPrincipal) {
    return this.shipping.listForSeller(org);
  }

  @Post()
  create(@CurrentOrganization() org: OrganizationPrincipal, @Req() req: AuthenticatedRequest, @Body() body: unknown) {
    return this.shipping.createForSeller(org, req.auth!.user.id, body);
  }

  @Post(':id/status')
  updateStatus(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentOrganization() org: OrganizationPrincipal, @Req() req: AuthenticatedRequest, @Body() body: unknown) {
    return this.shipping.updateStatus(org, req.auth!.user.id, id, body);
  }
}
