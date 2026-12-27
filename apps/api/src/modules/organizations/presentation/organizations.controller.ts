import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SecurityAuditService } from '../../auth/application/security-audit.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import {
  OrganizationContextGuard,
  type OrganizationRequest,
} from '../security/organization-context.guard.js';
import { OrganizationPermissionsGuard } from '../security/organization-permissions.guard.js';
import { RequireOrganizationPermissions } from '../security/organization-permissions.decorator.js';

const ORGANIZATION_TYPES = [
  'INDIVIDUAL',
  'COMPANY',
  'FACTORY',
  'DISTRIBUTOR',
  'WHOLESALER',
  'RETAILER',
  'OTHER',
] as const;

const ASSIGNABLE_MEMBER_ROLES = [
  'ADMIN',
  'BUYER',
  'PURCHASING_MANAGER',
  'FINANCE_MANAGER',
  'SELLER_MANAGER',
  'WAREHOUSE_MANAGER',
  'STAFF',
] as const;

class CreateOrganizationDto {
  @IsString()
  @Length(2, 200)
  name!: string;

  @IsOptional()
  @IsIn(ORGANIZATION_TYPES)
  type?: (typeof ORGANIZATION_TYPES)[number];
}

class ChangeMemberRoleDto {
  @IsIn(ASSIGNABLE_MEMBER_ROLES)
  role!: (typeof ASSIGNABLE_MEMBER_ROLES)[number];

  @IsOptional()
  @IsString()
  @Length(3, 300)
  reason?: string;
}
function cleanText(value: string, max: number): string {
  return Array.from(value)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join('')
    .trim()
    .slice(0, max);
}

@Controller('organizations')
export class OrganizationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: SecurityAuditService,
  ) {}

  @Post()
  @UseGuards(SessionAuthGuard)
  async createOrganization(@Body() body: CreateOrganizationDto, @Req() request: AuthenticatedRequest) {
    const name = cleanText(body.name, 200);
    const type = body.type ?? 'COMPANY';
    const slug = `org-${randomBytes(8).toString('hex')}`;
    const userId = request.auth!.user.id;
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: { name, slug, type, status: 'PENDING' },
        select: { id: true, name: true, slug: true, type: true, status: true, createdAt: true },
      });
      await tx.organizationMembership.create({
        data: {
          organizationId: organization.id,
          userId,
          role: 'OWNER',
          status: 'ACTIVE',
          isDefault: true,
          joinedAt: now,
        },
      });
      await this.audit.record(
        {
          eventType: 'ORGANIZATION_CREATED',
          outcome: 'SUCCESS',
          actorUserId: userId,
          subjectUserId: userId,
          sessionId: request.auth!.sessionId,
          ipAddress: request.ip ?? null,
          userAgent: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null,
          metadata: { organizationId: organization.id, type },
        },
        tx,
      );
      return organization;
    });

    return { organization: result, role: 'OWNER' };
  }

  @Get()
  @UseGuards(SessionAuthGuard)
  async listMyOrganizations(@Req() request: AuthenticatedRequest) {
    const memberships = await this.prisma.organizationMembership.findMany({
      where: { userId: request.auth!.user.id, status: 'ACTIVE', organization: { deletedAt: null } },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        role: true,
        status: true,
        organizationId: true,
        organization: { select: { id: true, name: true, type: true, status: true } },
      },
    });
    return { items: memberships };
  }

  @Get('current')
  @UseGuards(SessionAuthGuard, OrganizationContextGuard)
  getCurrentOrganization(@Req() request: OrganizationRequest) {
    return { organization: request.organization };
  }

  @Get('current/members')
  @UseGuards(SessionAuthGuard, OrganizationContextGuard, OrganizationPermissionsGuard)
  @RequireOrganizationPermissions('members:read')
  async listMembers(@Req() request: OrganizationRequest) {
    const organizationId = request.organization!.id;
    const rows = await this.prisma.organizationMembership.findMany({
      where: { organizationId, status: { not: 'REMOVED' } },
      orderBy: { createdAt: 'asc' },
      take: 200,
      select: {
        id: true,
        role: true,
        status: true,
        joinedAt: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            displayName: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
      },
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        role: row.role,
        status: row.status,
        joinedAt: row.joinedAt,
        createdAt: row.createdAt,
        user: row.user,
      })),
    };
  }

  @Patch('current/members/:membershipId/role')
  @UseGuards(SessionAuthGuard, OrganizationContextGuard, OrganizationPermissionsGuard)
  @RequireOrganizationPermissions('members:manage')
  async changeMemberRole(
    @Param('membershipId', new ParseUUIDPipe({ version: '4' })) membershipId: string,
    @Body() body: ChangeMemberRoleDto,
    @Req() request: OrganizationRequest,
  ) {
    const org = request.organization!;
    const meta = {
      ipAddress: request.ip ?? null,
      userAgent: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null,
    };

    const updated = await this.prisma.$transaction(async (tx) => {
      // Scope strictly by organizationId — cross-tenant IDs are indistinguishable from missing rows.
      const target = await tx.organizationMembership.findFirst({
        where: { id: membershipId, organizationId: org.id },
        select: { id: true, userId: true, role: true, status: true },
      });
      if (!target || target.status === 'REMOVED') {
        throw new NotFoundException('عضویت مورد نظر در این سازمان یافت نشد.');
      }
      if (target.role === 'OWNER' || body.role === ('OWNER' as never)) {
        throw new ForbiddenException('نقش مالک سازمان قابل تغییر نیست.');
      }
      if ((target.role === 'ADMIN' || body.role === 'ADMIN') && org.role !== 'OWNER') {
        throw new ForbiddenException('فقط مالک سازمان می‌تواند نقش مدیر سازمان را اعطا یا تغییر دهد.');
      }

      const row = await tx.organizationMembership.update({
        where: { id: target.id },
        data: { role: body.role },
        select: { id: true, role: true, status: true, userId: true },
      });

      await this.audit.record(
        {
          eventType: 'ORG_MEMBER_ROLE_CHANGED',
          outcome: 'SUCCESS',
          actorUserId: request.auth!.user.id,
          subjectUserId: target.userId,
          sessionId: request.auth!.sessionId,
          ...meta,
          metadata: {
            organizationId: org.id,
            membershipId: target.id,
            fromRole: target.role,
            toRole: body.role,
          },
        },
        tx,
      );
      return row;
    });

    return updated;
  }

  @Delete('current/members/:membershipId')
  @UseGuards(SessionAuthGuard, OrganizationContextGuard, OrganizationPermissionsGuard)
  @RequireOrganizationPermissions('members:manage')
  async removeMember(
    @Param('membershipId', new ParseUUIDPipe({ version: '4' })) membershipId: string,
    @Req() request: OrganizationRequest,
  ) {
    const org = request.organization!;
    const target = await this.prisma.organizationMembership.findFirst({
      where: { id: membershipId, organizationId: org.id, status: { not: 'REMOVED' } },
      select: { id: true, userId: true, role: true },
    });
    if (!target) throw new NotFoundException('عضویت مورد نظر در این سازمان یافت نشد.');
    if (target.role === 'OWNER' || (target.role === 'ADMIN' && org.role !== 'OWNER')) {
      throw new ForbiddenException('امکان حذف این عضو با نقش فعلی وجود ندارد.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.organizationMembership.update({
        where: { id: target.id },
        data: { status: 'REMOVED', isDefault: false },
      });
      await this.audit.record(
        {
          eventType: 'ORG_MEMBER_REMOVED',
          outcome: 'SUCCESS',
          actorUserId: request.auth!.user.id,
          subjectUserId: target.userId,
          sessionId: request.auth!.sessionId,
          ipAddress: request.ip ?? null,
          metadata: { organizationId: org.id, membershipId: target.id, fromRole: target.role },
        },
        tx,
      );
    });

    return { success: true };
  }
}
