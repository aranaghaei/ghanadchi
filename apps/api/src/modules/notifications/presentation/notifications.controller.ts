import { Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { NotificationsService } from '../application/notifications.service.js';

@Controller('notifications')
@UseGuards(SessionAuthGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest, @Query('unreadOnly') unreadOnly?: string) {
    const limitRaw = 50;
    return this.notifications.list(req.auth!.user.id, {
      unreadOnly: unreadOnly === 'true' || unreadOnly === '1',
      limit: limitRaw,
    });
  }

  @Get('unread-count')
  async unreadCount(@Req() req: AuthenticatedRequest) {
    const result = await this.notifications.list(req.auth!.user.id, { limit: 1 });
    return { unreadCount: result.unreadCount };
  }

  @Post('read-all')
  markAllRead(@Req() req: AuthenticatedRequest) {
    return this.notifications.markAllRead(req.auth!.user.id);
  }

  @Post(':id/read')
  markRead(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.notifications.markRead(req.auth!.user.id, id);
  }
}
