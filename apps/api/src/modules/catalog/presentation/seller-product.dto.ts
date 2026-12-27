import { IsIn, IsOptional, IsString, IsUUID, Length, Matches, MaxLength } from 'class-validator';

export const SELLER_PRODUCT_UNITS = ['PIECE','KILOGRAM','GRAM','TON','LITER','MILLILITER','BOX','PACK','BAG','CARTON','SET','OTHER'] as const;

export class CreateSellerProductDto {
  @IsString() @Length(3, 255) name!: string;
  @IsUUID('4') categoryId!: string;
  @IsIn(SELLER_PRODUCT_UNITS) unit!: (typeof SELLER_PRODUCT_UNITS)[number];
  @Matches(/^\d{1,15}$/) priceToman!: string;
  @Matches(/^\d{1,9}(\.\d{1,3})?$/) minimumQuantity!: string;
  @Matches(/^\d{1,9}(\.\d{1,3})?$/) stockQuantity!: string;
  @IsOptional() @IsString() @MaxLength(500) shortDescription?: string;
  @IsOptional() @IsString() @MaxLength(10000) description?: string;
  @IsOptional() @IsString() @MaxLength(100) sku?: string;
}
