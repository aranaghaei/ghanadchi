import { BadRequestException, ConflictException, Controller, Post, Body, Req, UseGuards } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { SELLER_PRODUCT_UNITS } from '../../catalog/presentation/seller-product.dto.js';
import { SellerContextService } from '../application/seller-context.service.js';

const UNITS = new Set<string>(SELLER_PRODUCT_UNITS);

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return Array.from(value)
    .filter((c) => c.charCodeAt(0) > 0x1f && c.charCodeAt(0) !== 0x7f)
    .join('')
    .trim()
    .slice(0, max);
}

type BulkRow = {
  name?: unknown;
  shortDescription?: unknown;
  description?: unknown;
  categorySlug?: unknown;
  brandSlug?: unknown;
  unit?: unknown;
  sku?: unknown;
  priceToman?: unknown;
  minimumQuantity?: unknown;
  stockQuantity?: unknown;
};

@Controller('seller/products')
@UseGuards(SessionAuthGuard)
export class SellerBulkController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: SellerContextService,
  ) {}

  @Post('bulk')
  async bulkCreate(@Body() body: { rows?: unknown }, @Req() req: AuthenticatedRequest) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { roles: ['OWNER', 'ADMIN', 'SELLER_MANAGER'] });
    if (!Array.isArray(body?.rows) || body.rows.length === 0) throw new BadRequestException('فایل یا ردیف‌های کالا خالی است.');
    if (body.rows.length > 100) throw new BadRequestException('حداکثر ۱۰۰ کالا در هر بار ورود گروهی مجاز است.');

    const categorySlugs = new Set<string>();
    const brandSlugs = new Set<string>();
    const prepared = (body.rows as BulkRow[]).map((raw, index) => {
      const rowNo = index + 1;
      const name = cleanText(raw.name, 255);
      if (name.length < 3) throw new BadRequestException(`ردیف ${rowNo}: نام کالا باید حداقل ۳ نویسه باشد.`);
      const unit = cleanText(raw.unit, 50);
      if (!UNITS.has(unit)) throw new BadRequestException(`ردیف ${rowNo}: واحد اندازه‌گیری معتبر نیست.`);
      const categorySlug = cleanText(raw.categorySlug, 200);
      if (!categorySlug) throw new BadRequestException(`ردیف ${rowNo}: دسته‌بندی الزامی است.`);
      categorySlugs.add(categorySlug);
      const brandSlug = cleanText(raw.brandSlug, 200) || null;
      if (brandSlug) brandSlugs.add(brandSlug);
      const priceRaw = String(raw.priceToman ?? '').trim();
      if (!/^\d{1,15}$/.test(priceRaw) || BigInt(priceRaw) <= 0n) throw new BadRequestException(`ردیف ${rowNo}: قیمت باید عدد صحیح مثبت به تومان باشد.`);
      const minRaw = String(raw.minimumQuantity ?? '1').trim();
      if (!/^\d{1,9}(\.\d{1,3})?$/.test(minRaw) || Number(minRaw) <= 0) throw new BadRequestException(`ردیف ${rowNo}: حداقل سفارش معتبر نیست.`);
      const stockRaw = String(raw.stockQuantity ?? '0').trim();
      if (!/^\d{1,9}(\.\d{1,3})?$/.test(stockRaw)) throw new BadRequestException(`ردیف ${rowNo}: موجودی اولیه معتبر نیست.`);
      return {
        rowNo,
        name,
        shortDescription: cleanText(raw.shortDescription, 500) || null,
        description: cleanText(raw.description, 10000) || null,
        unit,
        sku: cleanText(raw.sku, 100) || null,
        categorySlug,
        brandSlug,
        unitPriceRials: BigInt(priceRaw) * 10n,
        minimumQuantity: minRaw,
        stockQuantity: stockRaw,
      };
    });

    const [categories, brands] = await Promise.all([
      this.prisma.category.findMany({ where: { isActive: true, slug: { in: [...categorySlugs] } }, select: { id: true, slug: true } }),
      brandSlugs.size > 0
        ? this.prisma.brand.findMany({ where: { isActive: true, slug: { in: [...brandSlugs] } }, select: { id: true, slug: true } })
        : Promise.resolve([] as Array<{ id: string; slug: string }>),
    ]);
    const categoryBySlug = new Map(categories.map((c) => [c.slug, c.id]));
    const brandBySlug = new Map(brands.map((b) => [b.slug, b.id]));
    for (const row of prepared) {
      if (!categoryBySlug.has(row.categorySlug)) throw new BadRequestException(`ردیف ${row.rowNo}: دسته‌بندی «${row.categorySlug}» پیدا نشد.`);
      if (row.brandSlug && !brandBySlug.has(row.brandSlug)) throw new BadRequestException(`ردیف ${row.rowNo}: برند «${row.brandSlug}» پیدا نشد.`);
    }

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        let warehouse = await tx.warehouse.findFirst({ where: { organizationId: ctx.organizationId, status: 'ACTIVE', deletedAt: null }, orderBy: { isDefault: 'desc' } });
        if (!warehouse) {
          warehouse = await tx.warehouse.create({ data: { organizationId: ctx.organizationId, name: 'انبار اصلی', code: `MAIN-${randomUUID().slice(0, 8)}`, isDefault: true } });
        }
        const result: Array<{ offerId: string; productId: string; name: string; rowNo: number }> = [];
        for (const row of prepared) {
          const slugBase = row.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 180) || 'product';
          const slug = `${slugBase}-${randomUUID().slice(0, 8)}`;
          const product = await tx.product.create({
            data: {
              name: row.name,
              slug,
              shortDescription: row.shortDescription,
              description: row.description,
              baseUnit: row.unit as never,
              status: 'DRAFT',
              brandId: row.brandSlug ? brandBySlug.get(row.brandSlug)! : null,
              categories: { create: { categoryId: categoryBySlug.get(row.categorySlug)!, isPrimary: true } },
              variants: { create: { name: row.name.slice(0, 200), unit: row.unit as never, sku: row.sku, isDefault: true } },
            },
            select: { id: true, variants: { select: { id: true }, take: 1 } },
          });
          const offer = await tx.sellerOffer.create({
            data: {
              storeId: ctx.store.id,
              productId: product.id,
              variantId: product.variants[0]!.id,
              status: 'DRAFT',
              sellerSku: row.sku,
              unitPrice: row.unitPriceRials,
              currency: 'IRR',
              minimumQuantity: row.minimumQuantity,
              quantityStep: '1',
              preparationDays: 3,
            },
            select: { id: true },
          });
          await tx.inventoryLevel.create({
            data: { warehouseId: warehouse.id, offerId: offer.id, onHandQuantity: row.stockQuantity, reservedQuantity: '0' },
          });
          result.push({ offerId: offer.id, productId: product.id, name: row.name, rowNo: row.rowNo });
        }
        return result;
      });
      return {
        message: `${created.length} کالا به‌صورت پیش‌نویس ثبت شد. برای نمایش در بازارگاه، تصویر بارگذاری و درخواست تأیید ارسال کنید.`,
        createdCount: created.length,
        items: created,
      };
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002') {
        throw new ConflictException('یکی از کدهای کالا (SKU) تکراری است. ردیف‌ها را بررسی کنید.');
      }
      throw error;
    }
  }
}
