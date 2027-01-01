import { BadRequestException, Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { SellerInventoryService } from '../application/services/seller-inventory.service.js';

@Controller('seller/inventory')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class SellerInventoryController {
  constructor(private readonly inventory: SellerInventoryService) {}

  @Get()
  list(@CurrentOrganization() org: OrganizationPrincipal) {
    return this.inventory.listForSeller(org);
  }

  @Post('adjustments')
  adjust(@CurrentOrganization() org: OrganizationPrincipal, @Req() req: AuthenticatedRequest, @Body() body: unknown) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.inventory.adjust(org, req.auth!.user.id, body);
  }
}
