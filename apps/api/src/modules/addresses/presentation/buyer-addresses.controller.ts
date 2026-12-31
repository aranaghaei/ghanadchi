import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards, BadRequestException } from '@nestjs/common';
import { IsBoolean, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';

class AddressDto {
  @IsOptional() @IsIn(['BILLING','SHIPPING','OFFICE','WAREHOUSE','STORE','FACTORY','HEADQUARTERS','OTHER']) type?: any;
  @IsString() @Length(1, 100) title!: string;
  @IsOptional() @IsString() @MaxLength(160) recipient?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsString() @Length(1, 100) province!: string;
  @IsString() @Length(1, 100) city!: string;
  @IsOptional() @IsString() @MaxLength(100) district?: string;
  @IsOptional() @IsString() @Matches(/^\d{10}$/) postalCode?: string;
  @IsString() @Length(1, 1000) addressLine!: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
}

@Controller('buyer/addresses')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class BuyerAddressesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@CurrentOrganization() org: OrganizationPrincipal) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.prisma.organizationAddress.findMany({
      where: { organizationId: org.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      select: { id: true, type: true, title: true, recipient: true, phone: true, province: true, city: true, district: true, postalCode: true, addressLine: true, isDefault: true, createdAt: true, updatedAt: true },
    });
  }

  @Post()
  async create(@CurrentOrganization() org: OrganizationPrincipal, @Body() body: AddressDto) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.prisma.$transaction(async (tx) => {
      if (body.isDefault) {
        await tx.organizationAddress.updateMany({ where: { organizationId: org.id, isDefault: true }, data: { isDefault: false } });
      }
      const count = await tx.organizationAddress.count({ where: { organizationId: org.id } });
      return tx.organizationAddress.create({
        data: {
          organizationId: org.id,
          type: body.type ?? 'BUSINESS',
          title: body.title.trim(),
          recipient: body.recipient?.trim() || null,
          phone: body.phone?.trim() || null,
          province: body.province.trim(),
          city: body.city.trim(),
          district: body.district?.trim() || null,
          postalCode: body.postalCode?.trim() || null,
          addressLine: body.addressLine.trim(),
          isDefault: body.isDefault ?? count === 0,
        },
        select: { id: true, type: true, title: true, recipient: true, phone: true, province: true, city: true, district: true, postalCode: true, addressLine: true, isDefault: true, createdAt: true, updatedAt: true },
      });
    });
  }

  @Patch(':id')
  async update(@CurrentOrganization() org: OrganizationPrincipal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: AddressDto) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.organizationAddress.findFirst({ where: { id, organizationId: org.id }, select: { id: true } });
      if (!existing) throw new BadRequestException('Address not found.');
      if (body.isDefault) {
        await tx.organizationAddress.updateMany({ where: { organizationId: org.id, isDefault: true, id: { not: id } }, data: { isDefault: false } });
      }
      return tx.organizationAddress.update({
        where: { id },
        data: {
          ...(body.type ? { type: body.type } : {}),
          title: body.title.trim(),
          recipient: body.recipient?.trim() || null,
          phone: body.phone?.trim() || null,
          province: body.province.trim(),
          city: body.city.trim(),
          district: body.district?.trim() || null,
          postalCode: body.postalCode?.trim() || null,
          addressLine: body.addressLine.trim(),
          ...(typeof body.isDefault === 'boolean' ? { isDefault: body.isDefault } : {}),
        },
        select: { id: true, type: true, title: true, recipient: true, phone: true, province: true, city: true, district: true, postalCode: true, addressLine: true, isDefault: true, createdAt: true, updatedAt: true },
      });
    });
  }

  @Delete(':id')
  async remove(@CurrentOrganization() org: OrganizationPrincipal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    const existing = await this.prisma.organizationAddress.findFirst({ where: { id, organizationId: org.id }, select: { id: true, isDefault: true } });
    if (!existing) throw new BadRequestException('Address not found.');
    await this.prisma.$transaction(async (tx) => {
      await tx.organizationAddress.delete({ where: { id } });
      if (existing.isDefault) {
        const next = await tx.organizationAddress.findFirst({ where: { organizationId: org.id }, orderBy: { createdAt: 'desc' }, select: { id: true } });
        if (next) await tx.organizationAddress.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    });
    return { ok: true };
  }
}
