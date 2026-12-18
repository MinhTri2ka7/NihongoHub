import { ApiProperty } from '@nestjs/swagger';

export class MarketProductDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  japaneseTitle!: string;

  @ApiProperty({ enum: ['ebook', 'document', 'exam'] })
  category!: string;

  @ApiProperty({ enum: ['N1', 'N2', 'N3', 'N4', 'N5'] })
  level!: string;

  @ApiProperty()
  pages!: number;

  @ApiProperty()
  priceVnd!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Null means unlimited stock for digital products.',
  })
  stockQuantity!: number;

  @ApiProperty()
  description!: string;

  @ApiProperty({ type: [String] })
  contents!: string[];

  @ApiProperty({ nullable: true })
  coverImagePath!: string | null;
}

export class MarketProductsDto {
  @ApiProperty({ type: [MarketProductDto] })
  items!: MarketProductDto[];
}
