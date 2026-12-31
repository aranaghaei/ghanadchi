import { Body, Controller, Get, Headers, Post, Req, UseGuards, BadRequestException } from '@nestjs/common';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { BuyerCheckoutService } from '../application/buyer-checkout.service.js';

class CheckoutDto {
  @IsUUID('4') shippingAddressId!: string;
  @IsOptional() @IsUUID('4') billingAddressId?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

@Controller('buyer/checkout')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class BuyerCheckoutController {
  constructor(private readonly checkout: BuyerCheckoutService) {}

  @Get('preview')
  preview(@CurrentOrganization() org: OrganizationPrincipal, @Req() req: AuthenticatedRequest) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.checkout.preview(org.id, req.auth!.user.id);
  }

  @Post()
  create(
    @CurrentOrganization() org: OrganizationPrincipal,
    @Req() req: AuthenticatedRequest,
    @Body() body: CheckoutDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.checkout.checkout({
      organizationId: org.id,
      organizationRole: org.role,
      userId: req.auth!.user.id,
      idempotencyKey: idempotencyKey ?? '',
      shippingAddressId: body.shippingAddressId,
      billingAddressId: body.billingAddressId,
      notes: body.notes,
    });
  }
}
