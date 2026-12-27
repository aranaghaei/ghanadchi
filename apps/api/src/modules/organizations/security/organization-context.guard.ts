import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

export interface OrganizationPrincipal {
  id: string;
  name: string;
  role: string;
}

export interface OrganizationRequest extends AuthenticatedRequest {
  organization?: OrganizationPrincipal;
}

@Injectable()
export class OrganizationContextGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<OrganizationRequest>();
    const userId = request.auth?.user.id;
    const organizationId = request.headers['x-organization-id'];

    if (!userId) throw new UnauthorizedException();
    if (typeof organizationId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(organizationId)) {
      throw new ForbiddenException('A valid organization context is required.');
    }

    const membership = await this.prisma.organizationMembership.findFirst({
      where: {
        userId,
        organizationId,
        status: 'ACTIVE',
        organization: { status: 'ACTIVE', deletedAt: null },
      },
      select: {
        role: true,
        organization: { select: { id: true, name: true } },
      },
    });

    if (!membership) throw new ForbiddenException('You do not have access to this organization.');

    request.organization = {
      id: membership.organization.id,
      name: membership.organization.name,
      role: membership.role,
    };
    return true;
  }
}
