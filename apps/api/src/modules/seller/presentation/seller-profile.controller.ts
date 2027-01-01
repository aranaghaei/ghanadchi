import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { StorageService } from '../../../infrastructure/storage/storage.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { SellerContextService } from '../application/seller-context.service.js';

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = Array.from(value)
    .filter((c) => c.charCodeAt(0) > 0x1f && c.charCodeAt(0) !== 0x7f)
    .join('')
    .trim()
    .slice(0, max);
  return cleaned || null;
}

type ProfileBody = {
  // Organization fields
  legalName?: unknown;
  nationalId?: unknown;
  registrationNo?: unknown;
  economicCode?: unknown;
  description?: unknown;
  website?: unknown;
  email?: unknown;
  phone?: unknown;
  // Store fields
  name?: unknown;
  storeDescription?: unknown;
  supportPhone?: unknown;
  supportEmail?: unknown;
  preparationDays?: unknown;
  minimumOrderNote?: unknown;
};

const PROFILE_SELECT = {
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
  updatedAt: true,
  addresses: { orderBy: [{ isDefault: 'desc' as const }], take: 5, select: { id: true, title: true, province: true, city: true, addressLine: true, postalCode: true, phone: true, isDefault: true } },
  store: {
    select: {
      id: true, name: true, slug: true, description: true, status: true, supportPhone: true, supportEmail: true,
      preparationDays: true, minimumOrderNote: true, ratingAverage: true, ratingCount: true, publishedAt: true, createdAt: true, updatedAt: true,
    },
  },
};

@Controller('seller')
@UseGuards(SessionAuthGuard)
export class SellerProfileController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: SellerContextService,
    private readonly storage: StorageService,
  ) {}

  private async loadProfile(organizationId: string) {
    const organization: any = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: PROFILE_SELECT as any });
    if (!organization?.store) throw new BadRequestException('فروشگاه یافت نشد.');
    const verification = await this.prisma.verificationCase.findFirst({
      where: { organizationId, type: 'SELLER' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, type: true, status: true, referenceCode: true, submittedAt: true, reviewedAt: true, rejectionReason: true, createdAt: true,
        documents: { orderBy: { createdAt: 'desc' }, select: { id: true, documentType: true, originalName: true, mimeType: true, fileSize: true, isApproved: true, reviewNote: true, createdAt: true } },
      },
    });
    return { organization, verification: verification ? { ...verification, documents: verification.documents.map((d) => ({ ...d, fileSize: d.fileSize.toString() })) } : null };
  }

  @Get('profile')
  async getProfile(@Req() req: AuthenticatedRequest) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true });
    return { ...(await this.loadProfile(ctx.organizationId)), role: ctx.role };
  }

  @Get('company')
  async getCompany(@Req() req: AuthenticatedRequest) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true });
    return { ...(await this.loadProfile(ctx.organizationId)), role: ctx.role };
  }

  @Patch('profile')
  async updateProfile(@Req() req: AuthenticatedRequest, @Body() body: ProfileBody) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true });
    const orgData: Prisma.OrganizationUpdateInput = {};
    const storeData: Prisma.SellerStoreUpdateInput = {};

    const hasOrgField = ['legalName', 'nationalId', 'registrationNo', 'economicCode', 'description', 'website', 'email', 'phone'].some((k) => body[k as keyof ProfileBody] !== undefined);
    const hasStoreField = ['name', 'storeDescription', 'supportPhone', 'supportEmail', 'preparationDays', 'minimumOrderNote'].some((k) => body[k as keyof ProfileBody] !== undefined);
    if (!hasOrgField && !hasStoreField) throw new BadRequestException('تغییری برای ذخیره وجود ندارد.');
    if (hasOrgField && !SellerContextService.canManageOrganization(ctx.role)) {
      throw new ForbiddenException('فقط مالک یا مدیر سازمان می‌تواند اطلاعات حقوقی را تغییر دهد.');
    }

    if (body.legalName !== undefined) orgData.legalName = cleanText(body.legalName, 255);
    if (body.nationalId !== undefined) {
      const v = cleanText(body.nationalId, 20);
      if (v && !/^\d{10,11}$/.test(v)) throw new BadRequestException('شناسه ملی باید ۱۰ یا ۱۱ رقم باشد.');
      orgData.nationalId = v;
    }
    if (body.registrationNo !== undefined) orgData.registrationNo = cleanText(body.registrationNo, 50);
    if (body.economicCode !== undefined) {
      const v = cleanText(body.economicCode, 50);
      if (v && !/^\d{11}$/.test(v)) throw new BadRequestException('کد اقتصادی باید ۱۱ رقم باشد.');
      orgData.economicCode = v;
    }
    if (body.description !== undefined) orgData.description = cleanText(body.description, 5000);
    if (body.website !== undefined) {
      const v = cleanText(body.website, 500);
      if (v) {
        try {
          const url = new URL(v);
          if (!['http:', 'https:'].includes(url.protocol)) throw new Error('bad');
        } catch { throw new BadRequestException('نشانی وب‌سایت معتبر نیست.'); }
      }
      orgData.website = v;
    }
    if (body.email !== undefined) {
      const v = cleanText(body.email, 254);
      if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new BadRequestException('ایمیل معتبر نیست.');
      orgData.email = v;
    }
    if (body.phone !== undefined) {
      const v = cleanText(body.phone, 20);
      if (v && !/^[0-9+\-\s]{7,20}$/.test(v)) throw new BadRequestException('شماره تماس معتبر نیست.');
      orgData.phone = v;
    }

    if (body.name !== undefined) {
      const v = cleanText(body.name, 200);
      if (!v || v.length < 2) throw new BadRequestException('نام فروشگاه باید حداقل ۲ نویسه باشد.');
      storeData.name = v;
    }
    if (body.storeDescription !== undefined) storeData.description = cleanText(body.storeDescription, 5000);
    if (body.supportPhone !== undefined) {
      const v = cleanText(body.supportPhone, 20);
      if (v && !/^0\d{9,10}$/.test(v.replace(/[-\s]/g, ''))) throw new BadRequestException('شماره پشتیبانی باید با ۰ شروع شود و ۱۰ یا ۱۱ رقم باشد.');
      storeData.supportPhone = v;
    }
    if (body.supportEmail !== undefined) {
      const v = cleanText(body.supportEmail, 254);
      if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new BadRequestException('ایمیل پشتیبانی معتبر نیست.');
      storeData.supportEmail = v;
    }
    if (body.preparationDays !== undefined) {
      const days = Number(body.preparationDays);
      if (!Number.isInteger(days) || days < 1 || days > 30) throw new BadRequestException('مدت آماده‌سازی باید بین ۱ تا ۳۰ روز باشد.');
      storeData.preparationDays = days;
    }
    if (body.minimumOrderNote !== undefined) storeData.minimumOrderNote = cleanText(body.minimumOrderNote, 500);

    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(orgData).length > 0) await tx.organization.update({ where: { id: ctx.organizationId }, data: orgData });
      if (Object.keys(storeData).length > 0) await tx.sellerStore.update({ where: { id: ctx.store.id }, data: storeData });
    });
    return { message: 'اطلاعات با موفقیت ذخیره شد.', ...(await this.loadProfile(ctx.organizationId)) };
  }

  @Patch('company')
  async updateCompany(@Req() req: AuthenticatedRequest, @Body() body: ProfileBody) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true });
    if (!SellerContextService.canManageOrganization(ctx.role)) throw new ForbiddenException('فقط مالک یا مدیر سازمان می‌تواند اطلاعات شرکت را تغییر دهد.');
    const orgOnly: ProfileBody = {
      legalName: body.legalName, nationalId: body.nationalId, registrationNo: body.registrationNo, economicCode: body.economicCode,
      description: body.description, website: body.website, email: body.email, phone: body.phone,
    };
    if (!Object.values(orgOnly).some((v) => v !== undefined)) throw new BadRequestException('تغییری برای ذخیره وجود ندارد.');
    // Delegate to the same validation/update path.
    const orgData: Prisma.OrganizationUpdateInput = {};
    if (body.legalName !== undefined) orgData.legalName = cleanText(body.legalName, 255);
    if (body.nationalId !== undefined) {
      const v = cleanText(body.nationalId, 20);
      if (v && !/^\d{10,11}$/.test(v)) throw new BadRequestException('شناسه ملی باید ۱۰ یا ۱۱ رقم باشد.');
      orgData.nationalId = v;
    }
    if (body.registrationNo !== undefined) orgData.registrationNo = cleanText(body.registrationNo, 50);
    if (body.economicCode !== undefined) {
      const v = cleanText(body.economicCode, 50);
      if (v && !/^\d{11}$/.test(v)) throw new BadRequestException('کد اقتصادی باید ۱۱ رقم باشد.');
      orgData.economicCode = v;
    }
    if (body.description !== undefined) orgData.description = cleanText(body.description, 5000);
    if (body.website !== undefined) {
      const v = cleanText(body.website, 500);
      if (v) { try { const url = new URL(v); if (!['http:', 'https:'].includes(url.protocol)) throw new Error('bad'); } catch { throw new BadRequestException('نشانی وب‌سایت معتبر نیست.'); } }
      orgData.website = v;
    }
    if (body.email !== undefined) {
      const v = cleanText(body.email, 254);
      if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new BadRequestException('ایمیل معتبر نیست.');
      orgData.email = v;
    }
    if (body.phone !== undefined) {
      const v = cleanText(body.phone, 20);
      if (v && !/^[0-9+\-\s]{7,20}$/.test(v)) throw new BadRequestException('شماره تماس معتبر نیست.');
      orgData.phone = v;
    }
    await this.prisma.organization.update({ where: { id: ctx.organizationId }, data: orgData });
    return { message: 'اطلاعات شرکت ذخیره شد.', ...(await this.loadProfile(ctx.organizationId)) };
  }

  @Patch('store')
  async updateStore(@Req() req: AuthenticatedRequest, @Body() body: ProfileBody) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true });
    if (!SellerContextService.canManageStore(ctx.role)) throw new ForbiddenException('نقش شما اجازه ویرایش تنظیمات فروشگاه را ندارد.');
    const storeData: Prisma.SellerStoreUpdateInput = {};
    if (body.name !== undefined) {
      const v = cleanText(body.name, 200);
      if (!v || v.length < 2) throw new BadRequestException('نام فروشگاه باید حداقل ۲ نویسه باشد.');
      storeData.name = v;
    }
    if (body.storeDescription !== undefined) storeData.description = cleanText(body.storeDescription, 5000);
    if (body.supportPhone !== undefined) {
      const v = cleanText(body.supportPhone, 20);
      if (v && !/^0\d{9,10}$/.test(v.replace(/[-\s]/g, ''))) throw new BadRequestException('شماره پشتیبانی معتبر نیست.');
      storeData.supportPhone = v;
    }
    if (body.supportEmail !== undefined) {
      const v = cleanText(body.supportEmail, 254);
      if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new BadRequestException('ایمیل پشتیبانی معتبر نیست.');
      storeData.supportEmail = v;
    }
    if (body.preparationDays !== undefined) {
      const days = Number(body.preparationDays);
      if (!Number.isInteger(days) || days < 1 || days > 30) throw new BadRequestException('مدت آماده‌سازی باید بین ۱ تا ۳۰ روز باشد.');
      storeData.preparationDays = days;
    }
    if (body.minimumOrderNote !== undefined) storeData.minimumOrderNote = cleanText(body.minimumOrderNote, 500);
    if (Object.keys(storeData).length === 0) throw new BadRequestException('تغییری برای ذخیره وجود ندارد.');
    await this.prisma.sellerStore.update({ where: { id: ctx.store.id }, data: storeData });
    return { message: 'تنظیمات فروشگاه ذخیره شد.', ...(await this.loadProfile(ctx.organizationId)) };
  }

  @Get('verification')
  async getVerification(@Req() req: AuthenticatedRequest) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true });
    return { ...(await this.loadProfile(ctx.organizationId)), role: ctx.role };
  }

  @Post('verification/documents')
  async uploadVerificationDocument(
    @Req() req: AuthenticatedRequest,
    @Body() body: { documentType?: unknown; fileName?: unknown; mimeType?: unknown; contentBase64?: unknown },
  ) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true });
    const documentType = cleanText(body.documentType, 100);
    const fileName = cleanText(body.fileName, 255);
    const mimeType = cleanText(body.mimeType, 150);
    const contentBase64 = typeof body.contentBase64 === 'string' ? body.contentBase64 : '';
    if (!documentType || !fileName || !mimeType || !contentBase64) throw new BadRequestException('نوع مدرک، نام فایل و محتوای فایل الزامی است.');
    const allowed = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
    if (!allowed.has(mimeType)) throw new BadRequestException('فرمت مدرک باید PDF یا تصویر (JPG/PNG/WEBP) باشد.');
    const buffer = Buffer.from(contentBase64.includes(',') ? contentBase64.slice(contentBase64.indexOf(',') + 1) : contentBase64, 'base64');
    if (buffer.length === 0) throw new BadRequestException('فایل انتخاب‌شده خالی است.');
    if (buffer.length > 5 * 1024 * 1024) throw new BadRequestException('حجم هر مدرک حداکثر ۵ مگابایت است.');
    if (!this.storage.isConfigured) throw new ServiceUnavailableException('سرویس ذخیره‌سازی مدارک پیکربندی نشده است.');

    let verification = await this.prisma.verificationCase.findFirst({
      where: { organizationId: ctx.organizationId, type: 'SELLER', status: { in: ['PENDING', 'UNDER_REVIEW'] } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true },
    });
    if (verification?.status === 'UNDER_REVIEW') throw new BadRequestException('درخواست شما در حال بررسی است و امکان افزودن مدرک جدید وجود ندارد.');
    if (!verification) {
      const now = new Date();
      const referenceCode = `VER-${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}-${randomUUID().slice(0, 8).toUpperCase()}`;
      verification = await this.prisma.verificationCase.create({
        data: { organizationId: ctx.organizationId, createdById: ctx.userId, type: 'SELLER', status: 'PENDING', referenceCode },
        select: { id: true, status: true },
      });
    }
    const safeName = fileName.replace(/[^\w.\-]+/g, '_').slice(0, 120);
    const storageKey = `verification/${ctx.organizationId}/${verification.id}/${randomUUID()}-${safeName}`;
    await this.storage.upload({ key: storageKey, body: buffer, contentType: mimeType });
    const document = await this.prisma.verificationDocument.create({
      data: {
        caseId: verification.id, uploadedById: ctx.userId, documentType, storageKey,
        originalName: fileName, mimeType, fileSize: BigInt(buffer.length),
      },
      select: { id: true, documentType: true, originalName: true, mimeType: true, fileSize: true, createdAt: true },
    });
    return { message: 'مدرک با موفقیت بارگذاری شد.', document: { ...document, fileSize: document.fileSize.toString() }, caseStatus: verification.status };
  }

  @Post('verification/submit')
  async submitVerification(@Req() req: AuthenticatedRequest) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true });
    const org = await this.prisma.organization.findUnique({
      where: { id: ctx.organizationId },
      select: { legalName: true, nationalId: true, economicCode: true, store: { select: { id: true } } },
    });
    if (!org?.legalName?.trim() || !org.nationalId?.trim() || !org.economicCode?.trim()) {
      throw new BadRequestException('پیش از ارسال درخواست، نام حقوقی، شناسه ملی و کد اقتصادی را کامل کنید.');
    }
    const verification = await this.prisma.verificationCase.findFirst({
      where: { organizationId: ctx.organizationId, type: 'SELLER' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true, _count: { select: { documents: true } } },
    });
    if (!verification) throw new BadRequestException('ابتدا حداقل یک مدرک بارگذاری کنید.');
    if (verification.status === 'UNDER_REVIEW') throw new BadRequestException('درخواست شما پیش‌تر ارسال شده و در حال بررسی است.');
    if (verification.status === 'APPROVED') throw new BadRequestException('احراز هویت فروشگاه شما پیش‌تر تأیید شده است.');
    if (verification._count.documents === 0) throw new BadRequestException('برای ارسال درخواست، حداقل یک مدرک بارگذاری کنید.');
    const updated = await this.prisma.verificationCase.update({
      where: { id: verification.id },
      data: { status: 'UNDER_REVIEW', submittedAt: new Date(), rejectionReason: null },
      select: { id: true, status: true, submittedAt: true, referenceCode: true },
    });
    return { ...(await this.loadProfile(ctx.organizationId)), message: 'درخواست احراز هویت برای بررسی کارشناسان ارسال شد.', verification: updated };
  }

  @Get('verification/documents/:documentId/download')
  async downloadDocument(
    @Req() req: AuthenticatedRequest,
    @Param('documentId', new ParseUUIDPipe({ version: '4' })) documentId: string,
    @Res() res: Response,
  ) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true });
    const document = await this.prisma.verificationDocument.findFirst({
      where: { id: documentId, verificationCase: { organizationId: ctx.organizationId } },
      select: { storageKey: true, originalName: true, mimeType: true },
    });
    if (!document) throw new BadRequestException('مدرک مورد نظر یافت نشد.');
    if (!this.storage.isConfigured) throw new ServiceUnavailableException('سرویس ذخیره‌سازی مدارک پیکربندی نشده است.');
    const body = await this.storage.download(document.storageKey);
    res.setHeader('Content-Type', document.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(document.originalName)}`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(Buffer.from(body));
  }
}
