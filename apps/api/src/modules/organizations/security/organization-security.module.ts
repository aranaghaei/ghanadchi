import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module.js';
import { OrganizationContextGuard } from './organization-context.guard.js';
import { OrganizationPermissionsGuard } from './organization-permissions.guard.js';
import { OrganizationsController } from '../presentation/organizations.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [OrganizationsController],
  providers: [OrganizationContextGuard, OrganizationPermissionsGuard],
  exports: [OrganizationContextGuard, OrganizationPermissionsGuard],
})
export class OrganizationSecurityModule {}
