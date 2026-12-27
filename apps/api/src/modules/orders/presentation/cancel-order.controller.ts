import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { CancelOrderService } from '../application/services/cancel-order.service.js';

const BUYER_CANCELLATION_ROLES = ['OWNER', 'ADMIN', 'BUYER', 'PURCHASING_MANAGER'] as const;

@Controller('orders')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class CancelOrderController {
  constructor(private readonly cancelOrder: CancelOrderService) {}

  @Post(':orderId/cancel')
  async cancel(
    @Param('orderId', new ParseUUIDPipe({ version: '4' })) orderId: string,
    @CurrentOrganization() organization: OrganizationPrincipal,
    @Req() req: AuthenticatedRequest,
    @Body() body: { reason?: unknown },
  ) {
    if (!organization) throw new BadRequestException('Organization context is required.');
    if (!BUYER_CANCELLATION_ROLES.includes(organization.role as (typeof BUYER_CANCELLATION_ROLES)[number])) {
      throw new ForbiddenException('Your organization role cannot cancel buyer orders.');
    }
    if (typeof body?.reason !== 'string') {
      throw new BadRequestException('A cancellation reason is required.');
    }

    return this.cancelOrder.execute({
      orderId,
      buyerOrganizationId: organization.id,
      actorUserId: req.auth!.user.id,
      reason: body.reason,
    });
  }
}
