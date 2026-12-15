import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateMarketOrderItemDto {
  @ApiProperty({ example: 'grammar-n5' })
  @IsString()
  @MaxLength(100)
  productId!: string;

  @ApiProperty({ minimum: 1, maximum: 99, example: 1 })
  @IsInt()
  @Min(1)
  @Max(99)
  quantity!: number;
}

export class CreateMarketOrderDto {
  @ApiProperty({ type: [CreateMarketOrderItemDto], minItems: 1, maxItems: 50 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateMarketOrderItemDto)
  items!: CreateMarketOrderItemDto[];
}
