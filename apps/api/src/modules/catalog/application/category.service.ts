import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

const categorySelect = {
  id: true, parentId: true, name: true, nameEn: true, slug: true, description: true,
  seoTitle: true, seoDescription: true, iconKey: true, imageKey: true,
  sortOrder: true, isActive: true, createdAt: true, updatedAt: true,
} as const;

export interface CategoryInput {
  name: string; nameEn?: string | null; slug: string; parentId?: string | null;
  description?: string | null; seoTitle?: string | null; seoDescription?: string | null;
  iconKey?: string | null; imageKey?: string | null; sortOrder?: number; isActive?: boolean;
}

@Injectable()
export class CategoryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(includeInactive = false) {
    const rows = await this.prisma.category.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ parentId: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
      select: { ...categorySelect, _count: { select: { products: true, children: true } } },
    });
    const byId = new Map<string, (typeof rows)[number] & { children: unknown[] }>();
    for (const row of rows) byId.set(row.id, { ...row, children: [] });
    const roots: unknown[] = [];
    for (const row of byId.values()) {
      if (row.parentId && byId.has(row.parentId)) byId.get(row.parentId)!.children.push(row);
      else if (!row.parentId) roots.push(row);
    }
    return roots;
  }

  async getBySlug(slug: string) {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      select: {
        ...categorySelect,
        parent: { select: { id: true, name: true, slug: true } },
        children: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          select: { ...categorySelect, _count: { select: { products: true, children: true } } },
        },
      },
    });
    if (!category || !category.isActive) throw new NotFoundException('دسته‌بندی پیدا نشد.');
    return category;
  }

  async create(input: CategoryInput) {
    await this.assertParent(input.parentId ?? null);
    try {
      return await this.prisma.category.create({
        data: {
          ...this.toData(input),
          // Create requires name and slug; Partial<CategoryInput> inside toData
          // makes their inferred types optional, so set required fields last.
          name: input.name.trim(),
          slug: input.slug.trim().toLowerCase(),
          ...(input.parentId ? { parent: { connect: { id: input.parentId } } } : {}),
        },
        select: categorySelect,
      });
    } catch (error) { this.mapWriteError(error); }
  }

  async update(id: string, input: Partial<CategoryInput>) {
    const current = await this.prisma.category.findUnique({ where: { id }, select: categorySelect });
    if (!current) throw new NotFoundException('دسته‌بندی پیدا نشد.');
    if (input.parentId !== undefined) {
      if (input.parentId === id) throw new BadRequestException('دسته نمی‌تواند والد خودش باشد.');
      await this.assertParent(input.parentId);
      if (input.parentId && await this.isDescendant(input.parentId, id)) {
        throw new BadRequestException('انتقال دسته به یکی از زیرشاخه‌های خودش مجاز نیست.');
      }
    }
    try {
      return await this.prisma.category.update({
        where: { id },
        data: {
          ...this.toData(input),
          ...(input.parentId !== undefined
            ? { parent: input.parentId ? { connect: { id: input.parentId } } : { disconnect: true } }
            : {}),
        },
        select: categorySelect,
      });
    } catch (error) { this.mapWriteError(error); }
  }

  async remove(id: string) {
    const current = await this.prisma.category.findUnique({
      where: { id }, select: { id: true, _count: { select: { children: true, products: true } } },
    });
    if (!current) throw new NotFoundException('دسته‌بندی پیدا نشد.');
    if (current._count.children || current._count.products) {
      throw new ConflictException('این دسته دارای زیر‌دسته یا محصول است؛ ابتدا آن‌ها را منتقل یا غیرفعال کنید.');
    }
    await this.prisma.category.delete({ where: { id } });
    return { success: true };
  }

  private toData(input: Partial<CategoryInput>) {
    return {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.nameEn !== undefined ? { nameEn: input.nameEn?.trim() || null } : {}),
      ...(input.slug !== undefined ? { slug: input.slug.trim().toLowerCase() } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
      ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
      ...(input.iconKey !== undefined ? { iconKey: input.iconKey } : {}),
      ...(input.imageKey !== undefined ? { imageKey: input.imageKey } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    };
  }

  private async assertParent(parentId: string | null) {
    if (parentId && !await this.prisma.category.findUnique({ where: { id: parentId }, select: { id: true } })) {
      throw new BadRequestException('دسته والد معتبر نیست.');
    }
  }

  private async isDescendant(candidateId: string, ancestorId: string): Promise<boolean> {
    let cursor: string | null = candidateId;
    const seen = new Set<string>();
    while (cursor) {
      if (cursor === ancestorId) return true;
      if (seen.has(cursor)) throw new BadRequestException('ساختار درختی دسته‌بندی نامعتبر است.');
      seen.add(cursor);
      const parent: { parentId: string | null } | null = await this.prisma.category.findUnique({
        where: { id: cursor }, select: { parentId: true },
      });
      cursor = parent?.parentId ?? null;
    }
    return false;
  }

  private mapWriteError(error: unknown): never {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      throw new ConflictException('این شناسه یکتا قبلاً استفاده شده است.');
    }
    throw error;
  }
}
