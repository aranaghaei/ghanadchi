import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AdminContextController } from './presentation/admin-context.controller.js';
import { AdminIamController } from './presentation/admin-iam.controller.js';
import { PlatformRolesGuard } from './security/platform-roles.guard.js';
import { PlatformPermissionsGuard } from './security/platform-permissions.guard.js';
import { AdminPaymentsController } from './presentation/admin-payments.controller.js';
import { PaymentAuditService } from './application/payment-audit.service.js';
import { PaymentRefundService } from './application/payment-refund.service.js';
import { PaymentRefundReadinessService } from './application/payment-refund-readiness.service.js';
import { PaymentRefundExecutionMonitorService } from './application/payment-refund-execution-monitor.service.js';
import { PaymentRefundExecutionRecoveryService } from './application/payment-refund-execution-recovery.service.js';
import { PaymentRefundReconciliationService } from './application/payment-refund-reconciliation.service.js';
import { PaymentReconciliationReportService } from './application/payment-reconciliation-report.service.js';
import { SellerSettlementService } from './application/seller-settlement.service.js';
import { AdminSellerSettlementController } from './presentation/admin-seller-settlement.controller.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { StorageModule } from '../../infrastructure/storage/storage.module.js';
import { AdminDashboardController } from './presentation/admin-dashboard.controller.js';
import { AdminPlatformController } from './presentation/admin-platform.controller.js';
import { AdminCatalogController } from './presentation/admin-catalog.controller.js';
import { AdminOrdersController } from './presentation/admin-orders.controller.js';
import { AdminFinanceController } from './presentation/admin-finance.controller.js';

@Module({
  imports: [AuthModule, NotificationsModule, StorageModule],
  controllers: [
    AdminContextController,
    AdminPaymentsController,
    AdminIamController,
    AdminSellerSettlementController,
    AdminDashboardController,
    AdminPlatformController,
    AdminCatalogController,
    AdminOrdersController,
    AdminFinanceController,
  ],
  providers: [
    PlatformRolesGuard,
    PlatformPermissionsGuard,
    PaymentAuditService,
    PaymentRefundService,
    PaymentRefundReadinessService,
    PaymentRefundExecutionMonitorService,
    PaymentRefundExecutionRecoveryService,
    PaymentRefundReconciliationService,
    PaymentReconciliationReportService,
    SellerSettlementService,
  ],
})
export class AdminModule {}
