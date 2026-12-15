import { ApiProperty } from '@nestjs/swagger';

export class MarketOrderItemDto {
  @ApiProperty()
  productId!: string;

  @ApiProperty()
  productTitle!: string;

  @ApiProperty({ type: String, nullable: true })
  bookUrl!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  bookFileId!: string | null;

  @ApiProperty({ minimum: 1, maximum: 99 })
  quantity!: number;

  @ApiProperty({ minimum: 0 })
  unitPriceVnd!: number;

  @ApiProperty({ minimum: 0 })
  lineTotalVnd!: number;
}

export class MarketOrderDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: [MarketOrderItemDto] })
  items!: MarketOrderItemDto[];

  @ApiProperty({ minimum: 0 })
  totalAmountVnd!: number;

  @ApiProperty({ nullable: true })
  paymentCode!: string | null;

  @ApiProperty({ enum: ['BANK_TRANSFER', 'WALLET'] })
  paymentMethod!: string;

  @ApiProperty({ enum: ['PENDING_PAYMENT', 'EXPIRED', 'PAID', 'CANCELLED'] })
  status!: string;

  @ApiProperty({ format: 'date-time', nullable: true })
  expiresAt!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true })
  paidAt!: string | null;

  @ApiProperty({ minimum: 0, nullable: true })
  balanceAfterVnd!: number | null;
}
