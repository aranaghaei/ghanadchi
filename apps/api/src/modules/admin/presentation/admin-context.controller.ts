import { Controller, Get, Req, UseGuards, Query, ParseIntPipe, DefaultValuePipe } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { PlatformPermissionsGuard } from '../security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../security/platform-permissions.decorator.js';
import { platformPermissionsForRole } from '../security/platform-permissions.js';
import { PaymentReconciliationReportService } from '../application/payment-reconciliation-report.service.js';

@Controller('admin')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard)
export class AdminContextController {
  constructor(private readonly paymentReconciliation: PaymentReconciliationReportService) {}

  @Get('payments/reconciliation')
  @RequirePlatformPermissions('finance:read')
  getPaymentReconciliation(
    @Query('staleMinutes', new DefaultValuePipe(10), ParseIntPipe) staleMinutes: number,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number,
  ) {
    return this.paymentReconciliation.getReport({ staleMinutes, limit });
  }

  @Get('context')
  @RequirePlatformPermissions('admin:access')
  getContext(@Req() request: AuthenticatedRequest) {
    const role = request.auth!.user.platformRole;
    return {
      user: request.auth!.user,
      platformRole: role,
      permissions: platformPermissionsForRole(role),
      mfa: { verified: request.auth!.mfaVerified },
      capabilities: ['platform:read:dashboard'],
    };
  }
}
