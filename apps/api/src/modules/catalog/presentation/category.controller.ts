import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Public } from '../../auth/application/public.decorator.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { PlatformPermissionsGuard } from '../../admin/security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../../admin/security/platform-permissions.decorator.js';
import { CategoryService } from '../application/category.service.js';
import { CategoryDto } from './category.dto.js';

@Controller('catalog/categories')
export class PublicCategoryController {
  constructor(private readonly categories: CategoryService) {}
  @Public() @Get() list() { return this.categories.list(false); }
  @Public() @Get(':slug') get(@Param('slug') slug: string) { return this.categories.getBySlug(slug); }
}

@Controller('admin/categories')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard)
@RequirePlatformPermissions('content:manage')
export class AdminCategoryController {
  constructor(private readonly categories: CategoryService) {}
  @Get() list(@Query('includeInactive') includeInactive?: string) {
    return this.categories.list(includeInactive === 'true');
  }
  @Post() create(@Body() body: CategoryDto) { return this.categories.create(body); }
  @Patch(':id') update(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: CategoryDto) {
    return this.categories.update(id, body);
  }
  @Delete(':id') remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.categories.remove(id);
  }
}
