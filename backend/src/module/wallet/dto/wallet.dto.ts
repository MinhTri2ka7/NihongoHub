import { ApiProperty } from '@nestjs/swagger';

export class WalletTransactionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['CREDIT', 'DEBIT'] })
  type!: 'CREDIT' | 'DEBIT';

  @ApiProperty({ minimum: 1 })
  amountVnd!: number;

  @ApiProperty({ minimum: 0 })
  balanceAfterVnd!: number;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class WalletDto {
  @ApiProperty({ minimum: 0 })
  balanceVnd!: number;

  @ApiProperty({ type: [WalletTransactionDto] })
  transactions!: WalletTransactionDto[];
}

export class WalletTopupDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ minimum: 1 })
  amountVnd!: number;

  @ApiProperty()
  paymentCode!: string;

  @ApiProperty({ enum: ['PENDING', 'PAID', 'REVIEW_REQUIRED'] })
  status!: 'PENDING' | 'PAID' | 'REVIEW_REQUIRED';

  @ApiProperty({ format: 'uri' })
  qrImageUrl!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class WalletTopupStatusDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ minimum: 1 })
  amountVnd!: number;

  @ApiProperty({ enum: ['PENDING', 'PAID', 'REVIEW_REQUIRED'] })
  status!: 'PENDING' | 'PAID' | 'REVIEW_REQUIRED';

  @ApiProperty({ minimum: 0 })
  balanceVnd!: number;

  @ApiProperty({ format: 'date-time', nullable: true })
  paidAt!: string | null;
}
