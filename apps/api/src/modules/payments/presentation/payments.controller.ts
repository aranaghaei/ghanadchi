import {
  BadRequestException, Controller, Get, Headers, Param, ParseUUIDPipe,
  Post, Query, UseGuards,
} from '@nestjs/common';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { PaymentCheckoutService } from '../application/payment-checkout.service.js';
import { Public } from '../../auth/application/public.decorator.js';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentCheckoutService) {}

  @Post('orders/:orderId/checkout')
  @UseGuards(SessionAuthGuard, OrganizationContextGuard)
  startCheckout(
    @Param('orderId', new ParseUUIDPipe({ version: '4' })) orderId: string,
    @CurrentOrganization() organization: OrganizationPrincipal,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ) {
    if (!organization) throw new BadRequestException('Organization context is required.');
    return this.payments.startCheckout({
      orderId,
      organizationId: organization.id,
      organizationRole: organization.role,
      idempotencyKey: idempotencyKey ?? '',
    });
  }

  /** Public return endpoint. The callback is only a signal; server-side verify is authoritative. */
  @Public()
  @Get('zarinpal/callback')
  callback(
    @Query('Authority') authority: string | undefined,
    @Query('Status') status: string | undefined,
  ) {
    if (typeof authority !== 'string' || typeof status !== 'string') {
      throw new BadRequestException('Payment callback is incomplete.');
    }
    return this.payments.handleZarinpalCallback(authority, status.toUpperCase());
  }
}
