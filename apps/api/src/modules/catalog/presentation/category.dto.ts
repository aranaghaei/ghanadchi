import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator';

export class CategoryDto {
  @IsString() @Length(2, 160) name!: string;
  @IsOptional() @IsString() @Length(1, 160) nameEn?: string | null;
  @IsString() @Length(2, 180) slug!: string;
  @IsOptional() @IsUUID() parentId?: string | null;
  @IsOptional() @IsString() description?: string | null;
  @IsOptional() @IsString() @Length(1, 200) seoTitle?: string | null;
  @IsOptional() @IsString() @Length(1, 320) seoDescription?: string | null;
  @IsOptional() @IsString() @Length(1, 500) iconKey?: string | null;
  @IsOptional() @IsString() @Length(1, 500) imageKey?: string | null;
  @IsOptional() @IsInt() @Min(0) @Max(100000) sortOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
