import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { StepUpGuard } from '../../auth/application/step-up.guard.js';
import { RequireStepUp } from '../../auth/application/step-up.decorator.js';
import { PlatformPermissionsGuard } from '../security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../security/platform-permissions.decorator.js';
import { SellerSettlementService } from '../application/seller-settlement.service.js';

@Controller('admin/finance/seller-settlements')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard, StepUpGuard)
export class AdminSellerSettlementController {
  constructor(private readonly settlements: SellerSettlementService) {}

  @Get()
  @RequirePlatformPermissions('finance:read')
  list(@Query('status') status?: string, @Query('limit') limit?: string) { return this.settlements.list({ status, limit }); }

  @Post('generate-ready')
  @RequirePlatformPermissions('finance:reconcile')
  @RequireStepUp()
  generate(@Req() request: AuthenticatedRequest) { return this.settlements.generateReady(request.auth!.user.id); }

  @Post(':settlementId/mark-paid')
  @RequirePlatformPermissions('finance:reconcile')
  @RequireStepUp()
  markPaid(@Param('settlementId', new ParseUUIDPipe({ version: '4' })) settlementId: string, @Body() body: { payoutReference?: unknown; note?: unknown }, @Req() request: AuthenticatedRequest) {
    if (typeof body?.payoutReference !== 'string' || typeof body?.note !== 'string') throw new BadRequestException('External payout reference and note are required.');
    return this.settlements.markPaid({ settlementId, actorUserId: request.auth!.user.id, payoutReference: body.payoutReference, note: body.note });
  }
}
