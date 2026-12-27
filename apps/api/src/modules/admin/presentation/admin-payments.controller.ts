import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { StepUpGuard } from '../../auth/application/step-up.guard.js';
import { RequireStepUp } from '../../auth/application/step-up.decorator.js';
import { PaymentAuditService } from '../application/payment-audit.service.js';
import { PaymentRefundService } from '../application/payment-refund.service.js';
import { PaymentRefundReadinessService } from '../application/payment-refund-readiness.service.js';
import { PaymentRefundExecutionMonitorService } from '../application/payment-refund-execution-monitor.service.js';
import { PaymentRefundExecutionRecoveryService } from '../application/payment-refund-execution-recovery.service.js';
import { PaymentRefundReconciliationService } from '../application/payment-refund-reconciliation.service.js';
import { PlatformPermissionsGuard } from '../security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../security/platform-permissions.decorator.js';

@Controller('admin/payments')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard, StepUpGuard)
export class AdminPaymentsController {
  constructor(private readonly audit: PaymentAuditService, private readonly refunds: PaymentRefundService, private readonly refundReadiness: PaymentRefundReadinessService, private readonly refundExecutionMonitor: PaymentRefundExecutionMonitorService, private readonly refundExecutionRecovery: PaymentRefundExecutionRecoveryService, private readonly refundReconciliation: PaymentRefundReconciliationService) {}

  @Get('attempts/:attemptId')
  @RequirePlatformPermissions('finance:read')
  getAttempt(@Param('attemptId', new ParseUUIDPipe({ version: '4' })) attemptId: string) {
    return this.audit.getAttempt(attemptId);
  }

  @Get('refund-reconciliation-operations')
  @RequirePlatformPermissions('finance:read')
  listRefundReconciliationOperations(@Query('limit') limit?: string) {
    return this.refundReconciliation.listOperationsQueue(limit);
  }

  @Get('refund-execution-jobs')
  @RequirePlatformPermissions('finance:read')
  listRefundExecutionJobs(@Query('status') status?: string, @Query('limit') limit?: string) {
    return this.refundExecutionMonitor.list({ status, limit });
  }

  @Post('refund-execution-jobs/:jobId/quarantine-expired-lease')
  @RequirePlatformPermissions('finance:reconcile')
  @RequireStepUp()
  quarantineExpiredRefundExecutionLease(
    @Param('jobId', new ParseUUIDPipe({ version: '4' })) jobId: string,
    @Body() body: { reason?: unknown },
    @Req() request: AuthenticatedRequest,
  ) {
    if (typeof body?.reason !== 'string') throw new BadRequestException('A recovery reason is required.');
    return this.refundExecutionRecovery.quarantineExpiredLease({ jobId, actorUserId: request.auth!.user.id, reason: body.reason });
  }

  @Post('refund-execution-jobs/:jobId/reconciliation-evidence')
  @RequirePlatformPermissions('finance:reconcile')
  @RequireStepUp()
  recordRefundReconciliationEvidence(
    @Param('jobId', new ParseUUIDPipe({ version: '4' })) jobId: string,
    @Body() body: { source?: unknown; observation?: unknown; evidenceReference?: unknown; reason?: unknown; idempotencyKey?: unknown },
    @Req() request: AuthenticatedRequest,
  ) {
    if (typeof body?.source !== 'string' || typeof body?.observation !== 'string' || typeof body?.evidenceReference !== 'string' || typeof body?.reason !== 'string' || typeof body?.idempotencyKey !== 'string') {
      throw new BadRequestException('Evidence source, observation, reference, reason and idempotency key are required.');
    }
    return this.refundReconciliation.recordEvidence({ jobId, actorUserId: request.auth!.user.id, source: body.source, observation: body.observation, evidenceReference: body.evidenceReference, reason: body.reason, idempotencyKey: body.idempotencyKey });
  }

  @Post('refund-reconciliation-evidence/:evidenceId/review')
  @RequirePlatformPermissions('finance:reconcile')
  @RequireStepUp()
  reviewRefundReconciliationEvidence(
    @Param('evidenceId', new ParseUUIDPipe({ version: '4' })) evidenceId: string,
    @Body() body: { decision?: unknown; reason?: unknown; idempotencyKey?: unknown },
    @Req() request: AuthenticatedRequest,
  ) {
    if (typeof body?.decision !== 'string' || typeof body?.reason !== 'string' || typeof body?.idempotencyKey !== 'string') {
      throw new BadRequestException('Review decision, reason and idempotency key are required.');
    }
    return this.refundReconciliation.reviewEvidence({
      evidenceId,
      actorUserId: request.auth!.user.id,
      decision: body.decision,
      reason: body.reason,
      idempotencyKey: body.idempotencyKey,
    });
  }

  @Post('refund-reconciliation-evidence/:evidenceId/amount-match')
  @RequirePlatformPermissions('finance:reconcile')
  @RequireStepUp()
  matchRefundReconciliationEvidence(
    @Param('evidenceId', new ParseUUIDPipe({ version: '4' })) evidenceId: string,
    @Body() body: { observedAmountRials?: unknown; currency?: unknown; providerReference?: unknown; decision?: unknown; reason?: unknown; idempotencyKey?: unknown },
    @Req() request: AuthenticatedRequest,
  ) {
    if (typeof body?.observedAmountRials !== 'string' || typeof body?.currency !== 'string' ||
        typeof body?.providerReference !== 'string' || typeof body?.decision !== 'string' ||
        typeof body?.reason !== 'string' || typeof body?.idempotencyKey !== 'string') {
      throw new BadRequestException('Observed amount, currency, provider reference, decision, reason and idempotency key are required.');
    }
    return this.refundReconciliation.matchEvidence({
      evidenceId,
      actorUserId: request.auth!.user.id,
      observedAmountRials: body.observedAmountRials,
      currency: body.currency,
      providerReference: body.providerReference,
      decision: body.decision,
      reason: body.reason,
      idempotencyKey: body.idempotencyKey,
    });
  }

  @Post('refund-reconciliation-evidence/:evidenceId/disposition')
  @RequirePlatformPermissions('finance:reconcile')
  @RequireStepUp()
  decideRefundReconciliationDisposition(
    @Param('evidenceId', new ParseUUIDPipe({ version: '4' })) evidenceId: string,
    @Body() body: { decision?: unknown; reason?: unknown; idempotencyKey?: unknown },
    @Req() request: AuthenticatedRequest,
  ) {
    if (typeof body?.decision !== 'string' || typeof body?.reason !== 'string' || typeof body?.idempotencyKey !== 'string') {
      throw new BadRequestException('Disposition decision, reason and idempotency key are required.');
    }
    return this.refundReconciliation.decideDisposition({
      evidenceId, actorUserId: request.auth!.user.id,
      decision: body.decision, reason: body.reason, idempotencyKey: body.idempotencyKey,
    });
  }

  @Get('refund-execution-jobs/:jobId/reconciliation-evidence')
  @RequirePlatformPermissions('finance:read')
  listRefundReconciliationEvidence(@Param('jobId', new ParseUUIDPipe({ version: '4' })) jobId: string) {
    return this.refundReconciliation.listEvidence(jobId);
  }

  @Get('refunds/:refundId/execution-readiness')
  @RequirePlatformPermissions('finance:read')
  getRefundExecutionReadiness(@Param('refundId', new ParseUUIDPipe({ version: '4' })) refundId: string) {
    return this.refundReadiness.get(refundId);
  }

  @Get('refunds')
  @RequirePlatformPermissions('finance:read')
  listRefunds(@Query('status') status?: string) {
    return this.refunds.list(status);
  }

  @Post('attempts/:attemptId/refunds')
  @RequirePlatformPermissions('finance:refund:request')
  @RequireStepUp()
  requestRefund(
    @Param('attemptId', new ParseUUIDPipe({ version: '4' })) attemptId: string,
    @Body() body: { amountRials?: unknown; reason?: unknown; idempotencyKey?: unknown },
    @Req() request: AuthenticatedRequest,
  ) {
    if (typeof body?.amountRials !== 'string' || typeof body?.reason !== 'string' || typeof body?.idempotencyKey !== 'string') throw new BadRequestException('Amount, reason and idempotency key are required.');
    return this.refunds.request({ attemptId, actorUserId: request.auth!.user.id, amountRials: body.amountRials, reason: body.reason, idempotencyKey: body.idempotencyKey });
  }

  @Post('refunds/:refundId/approve')
  @RequirePlatformPermissions('finance:refund:approve')
  @RequireStepUp()
  approveRefund(@Param('refundId', new ParseUUIDPipe({ version: '4' })) refundId: string, @Body() body: { reason?: unknown }, @Req() request: AuthenticatedRequest) {
    if (typeof body?.reason !== 'string') throw new BadRequestException('A decision reason is required.');
    return this.refunds.decide({ refundId, actorUserId: request.auth!.user.id, approve: true, reason: body.reason });
  }

  @Post('refunds/:refundId/reject')
  @RequirePlatformPermissions('finance:refund:approve')
  @RequireStepUp()
  rejectRefund(@Param('refundId', new ParseUUIDPipe({ version: '4' })) refundId: string, @Body() body: { reason?: unknown }, @Req() request: AuthenticatedRequest) {
    if (typeof body?.reason !== 'string') throw new BadRequestException('A decision reason is required.');
    return this.refunds.decide({ refundId, actorUserId: request.auth!.user.id, approve: false, reason: body.reason });
  }

  @Post('attempts/:attemptId/notes')
  @RequirePlatformPermissions('finance:refund:request')
  @RequireStepUp()
  addNote(
    @Param('attemptId', new ParseUUIDPipe({ version: '4' })) attemptId: string,
    @Body() body: { reason?: unknown },
    @Req() request: AuthenticatedRequest,
  ) {
    if (typeof body?.reason !== 'string') throw new BadRequestException('A reason is required.');
    return this.audit.addNote({ attemptId, actorUserId: request.auth!.user.id, reason: body.reason });
  }
}
