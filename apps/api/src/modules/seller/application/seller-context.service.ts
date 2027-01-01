import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

const SELLER_ROLES = ['OWNER', 'ADMIN', 'SELLER_MANAGER'] as const;
const STORE_MANAGER_ROLES = ['OWNER', 'ADMIN', 'SELLER_MANAGER', 'WAREHOUSE_MANAGER', 'STAFF'] as const;

export type SellerContext = {
  userId: string;
  organizationId: string;
  role: string;
  store: { id: string; name: string; slug: string; status: string };
};

@Injectable()
export class SellerContextService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolves the seller store for the authenticated user from DB membership. */
  async requireStore(userId: string, options?: { allowAnyOrganizationStatus?: boolean; roles?: readonly string[] }): Promise<SellerContext> {
    const roles = options?.roles ?? SELLER_ROLES;
    const membership = await this.prisma.organizationMembership.findFirst({
      where: {
        userId,
        status: 'ACTIVE',
        role: { in: [...roles] as never[] },
        organization: {
          deletedAt: null,
          ...(options?.allowAnyOrganizationStatus ? { status: { not: 'ARCHIVED' } } : { status: 'ACTIVE' }),
        },
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      select: { organizationId: true, role: true },
    });
    if (!membership) throw new ForbiddenException('دسترسی فروشندگی برای حساب شما تأیید نشد.');
    const store = await this.prisma.sellerStore.findUnique({
      where: { organizationId: membership.organizationId },
      select: { id: true, name: true, slug: true, status: true },
    });
    if (!store) throw new NotFoundException('فروشگاهی برای سازمان شما ثبت نشده است.');
    if (store.status === 'SUSPENDED' || store.status === 'CLOSED') {
      throw new ForbiddenException('فروشگاه شما در حال حاضر امکان دسترسی به این بخش را ندارد.');
    }
    return {
      userId,
      organizationId: membership.organizationId,
      role: membership.role,
      store,
    };
  }

  static canManageStore(role: string): boolean {
    return ['OWNER', 'ADMIN', 'SELLER_MANAGER'].includes(role);
  }

  static canManageOrganization(role: string): boolean {
    return ['OWNER', 'ADMIN'].includes(role);
  }

  static storeManagerRoles = STORE_MANAGER_ROLES;
}
