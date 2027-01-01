import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUSES } from '../application/support.service.js';

export class AttachmentInputDto {
  @IsString()
  @Length(1, 120)
  fileName!: string;

  @IsString()
  @Length(3, 150)
  mimeType!: string;

  @IsString()
  @MaxLength(3_000_000)
  contentBase64!: string;
}

export class CreateTicketDto {
  @IsIn(TICKET_CATEGORIES)
  category!: (typeof TICKET_CATEGORIES)[number];

  @IsOptional()
  @IsIn(TICKET_PRIORITIES)
  priority?: (typeof TICKET_PRIORITIES)[number];

  @IsString()
  @Length(3, 200)
  subject!: string;

  @IsString()
  @Length(5, 5000)
  body!: string;

  @IsOptional()
  @IsUUID('4')
  orderId?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => AttachmentInputDto)
  attachments?: AttachmentInputDto[];
}

export class ReplyTicketDto {
  @IsString()
  @Length(1, 5000)
  body!: string;

  @IsOptional()
  @IsBoolean()
  isInternal?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => AttachmentInputDto)
  attachments?: AttachmentInputDto[];
}

export class UpdateTicketDto {
  @IsOptional()
  @IsIn(TICKET_STATUSES)
  status?: (typeof TICKET_STATUSES)[number];

  @IsOptional()
  @IsIn(TICKET_PRIORITIES)
  priority?: (typeof TICKET_PRIORITIES)[number];
}
