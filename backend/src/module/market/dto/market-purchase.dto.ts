import { ApiProperty } from '@nestjs/swagger';

export class MarketPurchaseItemDto {
  @ApiProperty()
  productId!: string;

  @ApiProperty()
  productTitle!: string;

  @ApiProperty({
    format: 'uri',
    nullable: true,
    description: 'HTTPS URL of purchased content.',
  })
  bookUrl!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  bookFileId!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true })
  purchasedAt!: string | null;
}

export class MarketPurchasesDto {
  @ApiProperty({ type: [MarketPurchaseItemDto] })
  items!: MarketPurchaseItemDto[];
}
