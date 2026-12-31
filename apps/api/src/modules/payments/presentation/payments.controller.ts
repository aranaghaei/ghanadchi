import {
  BadRequestException, Controller, Get, Headers, Param, ParseUUIDPipe,
  Post, Query, Res, UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { PaymentCheckoutService } from '../application/payment-checkout.service.js';
import { Public } from '../../auth/application/public.decorator.js';
import { ConfigService } from '@nestjs/config';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentCheckoutService, private readonly config: ConfigService) {}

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
  async callback(
    @Query('Authority') authority: string | undefined,
    @Query('Status') status: string | undefined,
    @Res() res: Response,
  ) {
    if (typeof authority !== 'string' || typeof status !== 'string') {
      throw new BadRequestException('Payment callback is incomplete.');
    }
    const result = await this.payments.handleZarinpalCallback(authority, status.toUpperCase());
    const frontend = (this.config.get<string>('FRONTEND_BASE_URL') || this.config.get<string>('WEB_BASE_URL') || 'http://localhost:3000').replace(/\/+$/, '');
    const orderId = (result as any).orderId ?? '';
    const paymentStatus = result.status === 'paid' || result.status === 'already-paid' ? 'success' : result.status === 'cancel-return-recorded' ? 'failed' : 'pending';
    const url = `${frontend}/order-confirmation?orderId=${encodeURIComponent(orderId)}&payment=${paymentStatus}`;
    return res.redirect(url);
  }
}
