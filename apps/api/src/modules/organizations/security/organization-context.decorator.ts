import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { OrganizationRequest } from './organization-context.guard.js';

export const CurrentOrganization = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<OrganizationRequest>().organization,
);
