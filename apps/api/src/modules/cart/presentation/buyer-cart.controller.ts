import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards, BadRequestException } from '@nestjs/common';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { Req } from '@nestjs/common';
import { CartService } from '../application/cart.service.js';

class AddCartItemDto { @IsUUID('4') offerId!: string; @IsString() quantity!: string; @IsOptional() @IsString() @MaxLength(500) note?: string; }
class UpdateCartItemDto { @IsString() quantity!: string; }

@Controller('buyer/cart')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class BuyerCartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  get(@CurrentOrganization() org: OrganizationPrincipal, @Req() req: AuthenticatedRequest) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.cart.getCart(org.id, req.auth!.user.id);
  }

  @Post('items')
  add(@CurrentOrganization() org: OrganizationPrincipal, @Req() req: AuthenticatedRequest, @Body() body: AddCartItemDto) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.cart.addItem(org.id, req.auth!.user.id, body);
  }

  @Patch('items/:id')
  update(@CurrentOrganization() org: OrganizationPrincipal, @Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: UpdateCartItemDto) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.cart.updateItem(org.id, req.auth!.user.id, id, body.quantity);
  }

  @Delete('items/:id')
  remove(@CurrentOrganization() org: OrganizationPrincipal, @Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.cart.removeItem(org.id, req.auth!.user.id, id);
  }

  @Delete()
  clear(@CurrentOrganization() org: OrganizationPrincipal, @Req() req: AuthenticatedRequest) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.cart.clear(org.id, req.auth!.user.id);
  }
}
