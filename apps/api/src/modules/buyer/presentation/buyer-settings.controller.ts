import { BadRequestException, Body, Controller, ForbiddenException, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';

const LANGUAGES = new Set(['fa', 'en']);
const CALENDARS = new Set(['jalali', 'gregorian']);
const MANAGER_ROLES = new Set(['OWNER', 'ADMIN']);

const DEFAULT_PERSONAL = { language: 'fa', calendar: 'jalali', notifyOrderStatus: true, notifyPromotions: false, notifySms: false };
const DEFAULT_ORG = { notifyOrderEvents: true, notifySettlementEvents: true, requireOrderApproval: false };

function pickBooleans(input: unknown, keys: string[]): Record<string, boolean> {
  if (typeof input !== 'object' || input === null) throw new BadRequestException('مقدار تنظیمات معتبر نیست.');
  const obj = input as Record<string, unknown>;
  const out: Record<string, boolean> = {};
  for (const key of keys) {
    if (obj[key] === undefined) continue;
    if (typeof obj[key] !== 'boolean') throw new BadRequestException(`مقدار «${key}» باید بله یا خیر باشد.`);
    out[key] = obj[key];
  }
  return out;
}

@Controller('buyer/settings')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class BuyerSettingsController {
  constructor(private readonly prisma: PrismaService) {}

  private async load(userId: string, orgId: string) {
    const [personal, org] = await Promise.all([
      this.prisma.userPreference.findUnique({ where: { userId } }),
      this.prisma.organizationPreference.findUnique({ where: { organizationId: orgId } }),
    ]);
    return {
      personal: personal
        ? { language: personal.language, calendar: personal.calendar, notifyOrderStatus: personal.notifyOrderStatus, notifyPromotions: personal.notifyPromotions, notifySms: personal.notifySms, updatedAt: personal.updatedAt.toISOString() }
        : { ...DEFAULT_PERSONAL, updatedAt: null },
      organization: org
        ? { notifyOrderEvents: org.notifyOrderEvents, notifySettlementEvents: org.notifySettlementEvents, requireOrderApproval: org.requireOrderApproval, updatedAt: org.updatedAt.toISOString() }
        : { ...DEFAULT_ORG, updatedAt: null },
    };
  }

  @Get()
  async get(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal) {
    const data = await this.load(req.auth!.user.id, org.id);
    return {
      ...data,
      organizationInfo: { id: org.id, name: org.name, role: org.role, canManageOrganization: MANAGER_ROLES.has(org.role) },
    };
  }

  @Patch()
  async update(
    @Req() req: AuthenticatedRequest,
    @CurrentOrganization() org: OrganizationPrincipal,
    @Body() body: { personal?: unknown; organization?: unknown },
  ) {
    if (body?.personal === undefined && body?.organization === undefined) {
      throw new BadRequestException('هیچ تغییری برای ذخیره ارسال نشده است.');
    }
    const userData: Record<string, any> = {};
    if (body?.personal !== undefined) {
      if (typeof body.personal !== 'object' || body.personal === null) throw new BadRequestException('تنظیمات شخصی معتبر نیست.');
      const p = body.personal as Record<string, unknown>;
      if (p.language !== undefined) {
        if (typeof p.language !== 'string' || !LANGUAGES.has(p.language)) throw new BadRequestException('زبان انتخاب‌شده پشتیبانی نمی‌شود.');
        userData.language = p.language;
      }
      if (p.calendar !== undefined) {
        if (typeof p.calendar !== 'string' || !CALENDARS.has(p.calendar)) throw new BadRequestException('تقویم انتخاب‌شده پشتیبانی نمی‌شود.');
        userData.calendar = p.calendar;
      }
      Object.assign(userData, pickBooleans(p, ['notifyOrderStatus', 'notifyPromotions', 'notifySms']));
    }
    const orgData: Record<string, any> = {};
    if (body?.organization !== undefined) {
      if (!MANAGER_ROLES.has(org.role)) throw new ForbiddenException('فقط مالک یا مدیر سازمان می‌تواند تنظیمات سازمانی را تغییر دهد.');
      Object.assign(orgData, pickBooleans(body.organization, ['notifyOrderEvents', 'notifySettlementEvents', 'requireOrderApproval']));
    }
    if (Object.keys(userData).length === 0 && Object.keys(orgData).length === 0) {
      throw new BadRequestException('هیچ تغییری برای ذخیره ارسال نشده است.');
    }
    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(userData).length > 0) {
        await tx.userPreference.upsert({
          where: { userId: req.auth!.user.id },
          create: { userId: req.auth!.user.id, ...userData },
          update: userData,
        });
      }
      if (Object.keys(orgData).length > 0) {
        await tx.organizationPreference.upsert({
          where: { organizationId: org.id },
          create: { organizationId: org.id, ...orgData },
          update: orgData,
        });
      }
    });
    const data = await this.load(req.auth!.user.id, org.id);
    return {
      message: 'تنظیمات ذخیره شد.',
      ...data,
      organizationInfo: { id: org.id, name: org.name, role: org.role, canManageOrganization: MANAGER_ROLES.has(org.role) },
    };
  }
}
