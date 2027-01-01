import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';

class UpdateBuyerProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  displayName?: string;
}

class UpdateBusinessInfoDto {
  @IsOptional()
  @IsString()
  @Length(2, 200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  legalName?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{10}$/)
  nationalId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  registrationNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  economicCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^[0-9+\-\s]{7,20}$/)
  phone?: string;
}

function cleanName(value: string | undefined, max: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = Array.from(value)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join('')
    .trim()
    .slice(0, max);
  return cleaned || null;
}

function cleanOptional(value: string | undefined, max: number): string | null {
  if (typeof value !== 'string') return null;
  return value.trim().slice(0, max) || null;
}

@Controller('buyer/profile')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class BuyerProfileController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getProfile(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    const userId = req.auth!.user.id;
    const [user, organization, unreadCount, orderCount, addressCount, openTicketCount] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          phone: true,
          firstName: true,
          lastName: true,
          displayName: true,
          status: true,
          platformRole: true,
          emailVerifiedAt: true,
          phoneVerifiedAt: true,
          lastLoginAt: true,
          createdAt: true,
        },
      }),
      this.prisma.organization.findUnique({
        where: { id: org.id },
        select: {
          id: true,
          name: true,
          legalName: true,
          slug: true,
          type: true,
          status: true,
          nationalId: true,
          registrationNo: true,
          economicCode: true,
          description: true,
          website: true,
          email: true,
          phone: true,
          createdAt: true,
        },
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
      this.prisma.order.count({ where: { buyerOrganizationId: org.id } }),
      this.prisma.organizationAddress.count({ where: { organizationId: org.id } }),
      this.prisma.supportTicket.count({ where: { audience: 'BUYER', createdByUserId: userId, organizationId: org.id, status: { not: 'CLOSED' } } }),
    ]);
    if (!user || !organization) throw new BadRequestException('پروفایل کاربر یافت نشد.');
    return {
      user,
      organization,
      membership: { role: org.role },
      stats: { unreadNotifications: unreadCount, orders: orderCount, addresses: addressCount, openTickets: openTicketCount },
    };
  }

  @Patch()
  async updateProfile(@Req() req: AuthenticatedRequest, @Body() body: UpdateBuyerProfileDto) {
    const data: { firstName?: string | null; lastName?: string | null; displayName?: string | null } = {};
    if (body.firstName !== undefined) data.firstName = cleanName(body.firstName, 100);
    if (body.lastName !== undefined) data.lastName = cleanName(body.lastName, 100);
    if (body.displayName !== undefined) data.displayName = cleanName(body.displayName, 160);
    if (Object.keys(data).length === 0) throw new BadRequestException('تغییری برای ذخیره وجود ندارد.');
    const user = await this.prisma.user.update({
      where: { id: req.auth!.user.id },
      data,
      select: { id: true, email: true, phone: true, firstName: true, lastName: true, displayName: true },
    });
    return { user };
  }

  @Patch('business')
  async updateBusinessInfo(
    @Req() req: AuthenticatedRequest,
    @CurrentOrganization() org: OrganizationPrincipal,
    @Body() body: UpdateBusinessInfoDto,
  ) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    if (!['OWNER', 'ADMIN'].includes(org.role)) {
      throw new ForbiddenException('فقط مالک یا مدیر سازمان می‌تواند اطلاعات کسب‌وکار را تغییر دهد.');
    }
    const data: Prisma.OrganizationUpdateInput = {};
    if (body.name !== undefined) {
      const cleanedName = cleanOptional(body.name, 200);
      if (!cleanedName) throw new BadRequestException('نام سازمان نمی‌تواند خالی باشد.');
      data.name = cleanedName;
    }
    if (body.legalName !== undefined) data.legalName = cleanOptional(body.legalName, 255);
    if (body.nationalId !== undefined) data.nationalId = body.nationalId.trim();
    if (body.registrationNo !== undefined) data.registrationNo = cleanOptional(body.registrationNo, 50);
    if (body.economicCode !== undefined) data.economicCode = cleanOptional(body.economicCode, 50);
    if (body.description !== undefined) data.description = cleanOptional(body.description, 5000);
    if (body.website !== undefined) {
      const website = cleanOptional(body.website, 500);
      if (website) {
        try {
          const parsed = new URL(website);
          if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('bad protocol');
        } catch {
          throw new BadRequestException('نشانی وب‌سایت معتبر نیست.');
        }
      }
      data.website = website;
    }
    if (body.email !== undefined) data.email = cleanOptional(body.email, 254);
    if (body.phone !== undefined) data.phone = cleanOptional(body.phone, 20);
    if (data.name === null) throw new BadRequestException('نام سازمان نمی‌تواند خالی باشد.');
    if (Object.keys(data).length === 0) throw new BadRequestException('تغییری برای ذخیره وجود ندارد.');
    const organization = await this.prisma.organization.update({
      where: { id: org.id },
      data,
      select: {
        id: true,
        name: true,
        legalName: true,
        type: true,
        status: true,
        nationalId: true,
        registrationNo: true,
        economicCode: true,
        description: true,
        website: true,
        email: true,
        phone: true,
        updatedAt: true,
      },
    });
    return { organization };
  }
}
