import { Module } from '@nestjs/common';
import { AuthService } from './application/auth.service.js';
import { OtpService } from './application/otp.service.js';
import { MfaService } from './application/mfa.service.js';
import { TotpService } from './application/totp.service.js';
import { RateLimitService } from './application/rate-limit.service.js';
import { SecurityAuditService } from './application/security-audit.service.js';
import { PasswordResetDeliveryService } from './application/password-reset-delivery.service.js';
import { CorsOriginGuard } from './application/cors-origin.guard.js';
import { SessionAuthGuard } from './application/session-auth.guard.js';
import { CsrfGuard } from './application/csrf.guard.js';
import { MfaEnforcementGuard } from './application/mfa-enforcement.guard.js';
import { StepUpGuard } from './application/step-up.guard.js';
import { AuthController } from './presentation/auth.controller.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    OtpService,
    MfaService,
    TotpService,
    RateLimitService,
    SecurityAuditService,
    PasswordResetDeliveryService,
    SessionAuthGuard,
    CorsOriginGuard,
    CsrfGuard,
    MfaEnforcementGuard,
    StepUpGuard,
  ],
  exports: [
    AuthService,
    OtpService,
    MfaService,
    TotpService,
    RateLimitService,
    SecurityAuditService,
    PasswordResetDeliveryService,
    SessionAuthGuard,
    CorsOriginGuard,
    CsrfGuard,
    MfaEnforcementGuard,
    StepUpGuard,
  ],
})
export class AuthModule {}
