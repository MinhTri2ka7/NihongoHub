import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AdminPageQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 10000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}

export class AdminProductsQueryDto extends AdminPageQueryDto {
  @ApiPropertyOptional({ enum: ['draft', 'published', 'archived'] })
  @IsOptional()
  @IsIn(['draft', 'published', 'archived'])
  status?: string;
  @ApiPropertyOptional({ enum: ['ebook', 'document', 'exam'] })
  @IsOptional()
  @IsIn(['ebook', 'document', 'exam'])
  category?: string;
  @ApiPropertyOptional({ enum: ['N1', 'N2', 'N3', 'N4', 'N5'] })
  @IsOptional()
  @IsIn(['N1', 'N2', 'N3', 'N4', 'N5'])
  level?: string;
}

export class AdminOrdersQueryDto extends AdminPageQueryDto {
  @ApiPropertyOptional({
    enum: ['PENDING_PAYMENT', 'PAID', 'EXPIRED', 'CANCELLED'],
  })
  @IsOptional()
  @IsIn(['PENDING_PAYMENT', 'PAID', 'EXPIRED', 'CANCELLED'])
  status?: string;
}

export class SaveAdminProductDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Length(1, 100)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug: string;
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  @Matches(/\S/)
  title: string;
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MaxLength(200)
  japaneseTitle: string;
  @ApiProperty({ enum: ['ebook', 'document', 'exam'] })
  @IsIn(['ebook', 'document', 'exam'])
  category: string;
  @ApiProperty({ enum: ['N1', 'N2', 'N3', 'N4', 'N5'] })
  @IsIn(['N1', 'N2', 'N3', 'N4', 'N5'])
  level: string;
  @ApiProperty({ minimum: 1, maximum: 100000 })
  @IsInt()
  @Min(1)
  @Max(100000)
  pages: number;
  @ApiProperty({ minimum: 0, maximum: 2147483647 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  priceVnd: number;
  @ApiProperty({ minimum: 0, maximum: 2147483647 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  stockQuantity: number;
  @ApiProperty({ maxLength: 20000 })
  @IsString()
  @MaxLength(20000)
  description: string;
  @ApiProperty({
    type: String,
    nullable: true,
    maxLength: 2048,
    description: 'HTTPS URL for purchased digital content.',
  })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2048)
  bookUrl: string | null = null;

  @ApiPropertyOptional({ enum: ['url', 'file'], default: 'url' })
  @IsIn(['url', 'file'])
  bookSource: string = 'url';

  @ApiPropertyOptional({ type: String, nullable: true, format: 'uuid' })
  @ValidateIf((_o, v) => v !== undefined && v !== null)
  @IsUUID()
  bookFileId: string | null = null;
  @ApiProperty({ type: [String], maxItems: 100 })
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  contents: string[];
  @ApiProperty({ enum: ['draft', 'published', 'archived'] })
  @IsIn(['draft', 'published', 'archived'])
  status: string;
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'New READY upload; omit to retain existing cover.',
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsUUID()
  coverImageId?: string;
  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Required when updating an existing product.',
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsISO8601({ strict: true })
  expectedUpdatedAt?: string;
}

export class RequestMarketImageUploadDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  fileName: string;
  @ApiProperty({ enum: ['image/jpeg', 'image/png', 'image/webp'] })
  @IsIn(['image/jpeg', 'image/png', 'image/webp'])
  contentType: string;
  @ApiProperty({ minimum: 1, maximum: 5242880 })
  @IsInt()
  @Min(1)
  @Max(5242880)
  sizeBytes: number;
}
