import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { PlatformPermissionsGuard } from '../../admin/security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../../admin/security/platform-permissions.decorator.js';
import { SupportService } from '../application/support.service.js';
import { CreateTicketDto, ReplyTicketDto, UpdateTicketDto } from './support.dto.js';

function sendAttachment(res: Response, file: { body: Uint8Array; fileName: string; mimeType: string }) {
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(Buffer.from(file.body));
}

@Controller('buyer/support/tickets')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class BuyerSupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal, @Query('status') status?: string) {
    return this.support.listBuyerTickets(req.auth!.user.id, org, status);
  }

  @Post()
  create(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal, @Body() body: CreateTicketDto) {
    return this.support.createBuyerTicket(req.auth!.user.id, { id: org.id, role: org.role }, body);
  }

  @Get(':id')
  detail(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.support.getBuyerTicket(id, req.auth!.user.id, org);
  }

  @Post(':id/messages')
  reply(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: ReplyTicketDto) {
    return this.support.replyBuyer(id, req.auth!.user.id, org, body);
  }

  @Post(':id/close')
  close(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.support.closeByRequester(id, req.auth!.user.id, org, 'BUYER');
  }

  @Get(':id/attachments/:attachmentId/download')
  async download(
    @Req() req: AuthenticatedRequest,
    @CurrentOrganization() org: OrganizationPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('attachmentId', new ParseUUIDPipe({ version: '4' })) attachmentId: string,
    @Res() res: Response,
  ) {
    const file = await this.support.downloadAttachment(id, attachmentId, { kind: 'buyer', userId: req.auth!.user.id, orgId: org.id });
    sendAttachment(res, file);
  }
}

@Controller('seller/support/tickets')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class SellerSupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal, @Query('status') status?: string) {
    return this.support.listSellerTickets(req.auth!.user.id, { id: org.id, role: org.role }, status);
  }

  @Post()
  create(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal, @Body() body: CreateTicketDto) {
    return this.support.createSellerTicket(req.auth!.user.id, { id: org.id, role: org.role }, body);
  }

  @Get(':id')
  detail(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.support.getSellerTicket(id, req.auth!.user.id, { id: org.id, role: org.role });
  }

  @Post(':id/messages')
  reply(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: ReplyTicketDto) {
    return this.support.replySeller(id, req.auth!.user.id, { id: org.id, role: org.role }, body);
  }

  @Post(':id/close')
  close(@Req() req: AuthenticatedRequest, @CurrentOrganization() org: OrganizationPrincipal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.support.closeByRequester(id, req.auth!.user.id, org, 'SELLER');
  }

  @Get(':id/attachments/:attachmentId/download')
  async download(
    @Req() req: AuthenticatedRequest,
    @CurrentOrganization() org: OrganizationPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('attachmentId', new ParseUUIDPipe({ version: '4' })) attachmentId: string,
    @Res() res: Response,
  ) {
    const file = await this.support.downloadAttachment(id, attachmentId, { kind: 'seller', userId: req.auth!.user.id, org: { id: org.id, role: org.role } });
    sendAttachment(res, file);
  }
}

@Controller('admin/support/tickets')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard)
@RequirePlatformPermissions('support:read')
export class AdminSupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  list(
    @Query('audience') audience?: string,
    @Query('status') status?: string,
    @Query('priority') priority?: string,
    @Query('category') category?: string,
  ) {
    return this.support.listAdminTickets({
      audience: audience || undefined,
      status: status || undefined,
      priority: priority || undefined,
      category: category || undefined,
    });
  }

  @Get(':id')
  detail(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.support.getAdminTicket(id);
  }

  @Post(':id/messages')
  reply(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: ReplyTicketDto) {
    return this.support.replyAdmin(id, req.auth!.user.id, req.auth!.user.platformRole, body);
  }

  @Patch(':id')
  update(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: UpdateTicketDto) {
    return this.support.updateAdminTicket(id, req.auth!.user.id, body);
  }

  @Get(':id/attachments/:attachmentId/download')
  async download(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('attachmentId', new ParseUUIDPipe({ version: '4' })) attachmentId: string,
    @Res() res: Response,
  ) {
    const file = await this.support.downloadAttachment(id, attachmentId, { kind: 'admin' });
    sendAttachment(res, file);
  }
}
