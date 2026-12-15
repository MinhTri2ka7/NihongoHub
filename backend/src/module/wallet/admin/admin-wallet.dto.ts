import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AdminWalletQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  page = 1;
  @ApiPropertyOptional({ default: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}
export class AdminTopupsQueryDto extends AdminWalletQueryDto {
  @ApiPropertyOptional({ enum: ['PENDING', 'PAID', 'REVIEW_REQUIRED'] })
  @IsOptional()
  @IsIn(['PENDING', 'PAID', 'REVIEW_REQUIRED'])
  status?: string;
}
export class AdminTransactionsQueryDto extends AdminWalletQueryDto {
  @ApiPropertyOptional({ enum: ['CREDIT', 'DEBIT'] })
  @IsOptional()
  @IsIn(['CREDIT', 'DEBIT'])
  type?: string;
}
export class AdminWalletRowDto {
  @ApiProperty() id: string;
  @ApiProperty() userId: string;
  @ApiProperty() email: string;
  @ApiProperty() balanceVnd: number;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
}
export class AdminTransactionRowDto {
  @ApiProperty() id: string;
  @ApiProperty() userId: string;
  @ApiProperty() email: string;
  @ApiProperty({ enum: ['CREDIT', 'DEBIT'] }) type: string;
  @ApiProperty() amountVnd: number;
  @ApiProperty() balanceAfterVnd: number;
  @ApiProperty({ type: String, nullable: true }) topupId: string | null;
  @ApiProperty({ type: String, nullable: true }) marketOrderId: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
}
export class AdminTopupRowDto {
  @ApiProperty() id: string;
  @ApiProperty() userId: string;
  @ApiProperty() email: string;
  @ApiProperty() paymentCode: string;
  @ApiProperty() amountVnd: number;
  @ApiProperty({ enum: ['PENDING', 'PAID', 'REVIEW_REQUIRED'] }) status: string;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  paidAt: Date | null;
}
class WalletPageDto {
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() pageSize: number;
}
export class AdminWalletsDto extends WalletPageDto {
  @ApiProperty({ type: [AdminWalletRowDto] }) items: AdminWalletRowDto[];
}
export class AdminTransactionsDto extends WalletPageDto {
  @ApiProperty({ type: [AdminTransactionRowDto] })
  items: AdminTransactionRowDto[];
}
export class AdminTopupsDto extends WalletPageDto {
  @ApiProperty({ type: [AdminTopupRowDto] }) items: AdminTopupRowDto[];
}
export class AdminWalletOverviewDto {
  @ApiProperty() reviewRequired: number;
}
