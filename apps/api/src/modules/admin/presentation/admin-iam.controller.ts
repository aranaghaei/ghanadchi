import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { StepUpGuard } from '../../auth/application/step-up.guard.js';
import { RequireStepUp } from '../../auth/application/step-up.decorator.js';
import { MfaService } from '../../auth/application/mfa.service.js';
import { SecurityAuditService } from '../../auth/application/security-audit.service.js';
import { PlatformPermissionsGuard } from '../security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../security/platform-permissions.decorator.js';
import { PLATFORM_ROLES, type PlatformRoleName } from '../security/platform-permissions.js';

const USER_STATUSES = ['PENDING', 'ACTIVE', 'SUSPENDED', 'DELETED'] as const;
const ASSIGNABLE_STATUSES = ['ACTIVE', 'SUSPENDED'] as const;

class ListUsersQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  search?: string;

  @IsOptional()
  @IsIn(USER_STATUSES)
  status?: (typeof USER_STATUSES)[number];

  @IsOptional()
  @IsIn(PLATFORM_ROLES)
  role?: PlatformRoleName;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

class ChangeUserStatusDto {
  @IsIn(ASSIGNABLE_STATUSES)
  status!: (typeof ASSIGNABLE_STATUSES)[number];

  @IsString()
  @Length(3, 500)
  reason!: string;
}

class ChangeUserRoleDto {
  @IsIn(PLATFORM_ROLES)
  platformRole!: PlatformRoleName;

  @IsString()
  @Length(3, 500)
  reason!: string;
}

class ResetUserMfaDto {
  @IsString()
  @Length(3, 500)
  reason!: string;
}

class ListAuditQueryDto {
  @IsOptional()
  @IsString()
  @Length(2, 80)
  eventType?: string;

  @IsOptional()
  @IsIn(['SUCCESS', 'FAILURE'])
  outcome?: string;

  @IsOptional()
  @IsString()
  @Length(36, 36)
  actorUserId?: string;

  @IsOptional()
  @IsString()
  @Length(36, 36)
  subjectUserId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

const ADMIN_USER_SELECT = {
  id: true,
  email: true,
  phone: true,
  displayName: true,
  firstName: true,
  lastName: true,
  status: true,
  platformRole: true,
  phoneVerifiedAt: true,
  lastLoginAt: true,
  createdAt: true,
  suspendedReason: true,
  totpCredential: { select: { status: true } },
} as const;

type AdminUserRow = Prisma.UserGetPayload<{ select: typeof ADMIN_USER_SELECT }>;

function toAdminUserItem(row: AdminUserRow) {
  const { totpCredential, ...rest } = row;
  return { ...rest, mfaEnabled: totpCredential?.status === 'ACTIVE' };
}

function requestMeta(request: AuthenticatedRequest) {
  return {
    ipAddress: request.ip ?? request.socket.remoteAddress ?? null,
    userAgent: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null,
  };
}

@Controller('admin')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard, StepUpGuard)
export class AdminIamController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mfaService: MfaService,
    private readonly audit: SecurityAuditService,
  ) {}

  @Get('users')
  @RequirePlatformPermissions('admin:users:read')
  async listUsers(@Query() query: ListUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.UserWhereInput = {
      deletedAt: query.status === 'DELETED' ? { not: null } : null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.role ? { platformRole: query.role } : {}),
      ...(query.search
        ? {
            OR: [
              { email: { contains: query.search, mode: 'insensitive' } },
              { phone: { contains: query.search } },
              { displayName: { contains: query.search, mode: 'insensitive' } },
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: ADMIN_USER_SELECT,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items: rows.map(toAdminUserItem), total, page, limit };
  }

  @Patch('users/:id/status')
  @RequirePlatformPermissions('admin:users:manage')
  @RequireStepUp()
  async changeUserStatus(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: ChangeUserStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = request.auth!.user;
    const meta = requestMeta(request);

    const target = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true, platformRole: true },
    });
    if (!target || target.status === 'DELETED') {
      throw new NotFoundException('کاربر مورد نظر یافت نشد.');
    }
    if (target.id === actor.id && body.status === 'SUSPENDED') {
      throw new ForbiddenException('امکان تعلیق حساب کاربری خودتان وجود ندارد.');
    }
    if (target.platformRole === 'SUPER_ADMIN' && actor.platformRole !== 'SUPER_ADMIN') {
      throw new ForbiddenException('فقط مدیر ارشد می‌تواند وضعیت حساب مدیر ارشد دیگری را تغییر دهد.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.user.update({
        where: { id: target.id },
        data: {
          status: body.status,
          suspendedReason: body.status === 'SUSPENDED' ? body.reason.trim() : null,
        },
        select: ADMIN_USER_SELECT,
      });

      if (body.status === 'SUSPENDED') {
        await tx.userSession.updateMany({
          where: { userId: target.id, revokedAt: null },
          data: { revokedAt: new Date(), revokeReason: 'ADMIN_SUSPENDED' },
        });
      }

      await this.audit.record(
        {
          eventType: body.status === 'SUSPENDED' ? 'ADMIN_USER_SUSPENDED' : 'ADMIN_USER_ACTIVATED',
          outcome: 'SUCCESS',
          actorUserId: actor.id,
          subjectUserId: target.id,
          sessionId: request.auth!.sessionId,
          ...meta,
          metadata: { reason: body.reason.trim(), previousStatus: target.status },
        },
        tx,
      );
      return row;
    });

    return toAdminUserItem(updated);
  }

  @Patch('users/:id/role')
  @RequirePlatformPermissions('admin:roles:manage')
  @RequireStepUp()
  async changeUserRole(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: ChangeUserRoleDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = request.auth!.user;
    const meta = requestMeta(request);
    if (id === actor.id) {
      throw new ForbiddenException('تغییر نقش کاربری خودتان مجاز نیست.');
    }

    const updated = await this.prisma.$transaction(
      async (tx) => {
        const target = await tx.user.findFirst({
          where: { id, deletedAt: null },
          select: { id: true, platformRole: true, status: true },
        });
        if (!target || target.status === 'DELETED') {
          throw new NotFoundException('کاربر مورد نظر یافت نشد.');
        }

        if (target.platformRole === 'SUPER_ADMIN' && body.platformRole !== 'SUPER_ADMIN') {
          await tx.$queryRaw<Array<{ locked: number }>>`
            WITH lock AS MATERIALIZED (
              SELECT pg_advisory_xact_lock(hashtextextended('ghanadchi:last-super-admin', 0))
            )
            SELECT COUNT(*)::int AS locked FROM lock
          `;
          const activeSuperAdmins = await tx.user.count({
            where: { platformRole: 'SUPER_ADMIN', status: 'ACTIVE', deletedAt: null },
          });
          if (activeSuperAdmins <= 1) {
            throw new ConflictException('حداقل یک حساب مدیر ارشد فعال باید باقی بماند.');
          }
        }

        const row = await tx.user.update({
          where: { id: target.id },
          data: { platformRole: body.platformRole },
          select: ADMIN_USER_SELECT,
        });

        // Role changes invalidate every active session of the target so permissions
        // and MFA requirements are re-evaluated from a fresh login.
        await tx.userSession.updateMany({
          where: { userId: target.id, revokedAt: null },
          data: { revokedAt: new Date(), revokeReason: 'ROLE_CHANGED' },
        });

        await this.audit.record(
          {
            eventType: 'ADMIN_ROLE_CHANGED',
            outcome: 'SUCCESS',
            actorUserId: actor.id,
            subjectUserId: target.id,
            sessionId: request.auth!.sessionId,
            ...meta,
            metadata: {
              fromRole: target.platformRole,
              toRole: body.platformRole,
              reason: body.reason.trim(),
            },
          },
          tx,
        );
        return row;
      },
      { isolationLevel: 'Serializable' },
    );

    return toAdminUserItem(updated);
  }

  @Post('users/:id/mfa/reset')
  @RequirePlatformPermissions('admin:mfa:reset')
  @RequireStepUp()
  async resetUserMfa(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: ResetUserMfaDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const actor = request.auth!.user;
    const target = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, platformRole: true },
    });
    if (!target) throw new NotFoundException('کاربر مورد نظر یافت نشد.');
    if (target.platformRole === 'SUPER_ADMIN' && actor.platformRole !== 'SUPER_ADMIN') {
      throw new ForbiddenException('بازنشانی احراز هویت دو مرحله‌ای مدیر ارشد فقط توسط مدیر ارشد مجاز است.');
    }

    await this.mfaService.adminReset(target.id, actor.id, body.reason.trim(), requestMeta(request));
    return {
      success: true,
      message: 'احراز هویت دو مرحله‌ای کاربر بازنشانی شد و نشست‌های فعال او پایان یافت.',
    };
  }

  @Get('audit-events')
  @RequirePlatformPermissions('admin:audit:read')
  async listAuditEvents(@Query() query: ListAuditQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const result = await this.audit.list({
      ...(query.eventType ? { eventType: query.eventType } : {}),
      ...(query.outcome ? { outcome: query.outcome } : {}),
      ...(query.actorUserId ? { actorUserId: query.actorUserId } : {}),
      ...(query.subjectUserId ? { subjectUserId: query.subjectUserId } : {}),
      limit,
      offset: (page - 1) * limit,
    });
    return { items: result.items, total: result.total, page, limit };
  }
}
