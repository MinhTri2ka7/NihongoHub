import { ApiProperty } from '@nestjs/swagger';

export class AdminProductDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty() japaneseTitle: string;
  @ApiProperty({ enum: ['ebook', 'document', 'exam'] }) category: string;
  @ApiProperty({ enum: ['N1', 'N2', 'N3', 'N4', 'N5'] }) level: string;
  @ApiProperty() pages: number;
  @ApiProperty() priceVnd: number;
  @ApiProperty() stockQuantity: number;
  @ApiProperty() description: string;
  @ApiProperty({ type: [String] }) contents: string[];
  @ApiProperty({ type: String, nullable: true }) bookUrl: string | null;
  @ApiProperty({ enum: ['url', 'file'] }) bookSource: string;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' }) bookFileId:
    string | null;
  @ApiProperty({ enum: ['draft', 'published', 'archived'] }) status: string;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
  @ApiProperty({ type: String, nullable: true }) coverImageId: string | null;
}
export class AdminPageDto {
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() pageSize: number;
}
export class AdminProductsDto extends AdminPageDto {
  @ApiProperty({ type: [AdminProductDto] }) items: AdminProductDto[];
}
export class AdminOrderDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) userId: string;
  @ApiProperty() buyerEmail: string;
  @ApiProperty() totalAmountVnd: number;
  @ApiProperty({ enum: ['PENDING_PAYMENT', 'PAID', 'EXPIRED', 'CANCELLED'] })
  status: string;
  @ApiProperty({ enum: ['BANK_TRANSFER', 'WALLET'] }) paymentMethod: string;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  paidAt: Date | null;
}
export class AdminOrdersDto extends AdminPageDto {
  @ApiProperty({ type: [AdminOrderDto] }) items: AdminOrderDto[];
}
export class AdminOrderItemDto {
  @ApiProperty() productId: string;
  @ApiProperty() productTitle: string;
  @ApiProperty() quantity: number;
  @ApiProperty() unitPriceVnd: number;
  @ApiProperty() lineTotalVnd: number;
}
export class AdminOrderDetailDto extends AdminOrderDto {
  @ApiProperty({ type: [AdminOrderItemDto] }) items: AdminOrderItemDto[];
}
export class AdminAuditDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() actorEmail: string;
  @ApiProperty({ enum: ['PRODUCT_CREATED', 'PRODUCT_UPDATED'] }) action: string;
  @ApiProperty() productId: string;
  @ApiProperty() productTitle: string;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
}
export class AdminAuditPageDto extends AdminPageDto {
  @ApiProperty({ type: [AdminAuditDto] }) items: AdminAuditDto[];
}
export class AdminOverviewDto {
  @ApiProperty() products: number;
  @ApiProperty() published: number;
  @ApiProperty() draft: number;
  @ApiProperty() paidOrders: number;
  @ApiProperty({
    description: 'Integer VND as decimal string to avoid aggregate overflow.',
  })
  revenueVnd: string;
}
export class AdminImageReadyDto {
  @ApiProperty({ format: 'uuid' }) imageId: string;
  @ApiProperty({ enum: ['READY'] }) status: string;
  @ApiProperty() imagePath: string;
}
export class AdminImageUploadDto {
  @ApiProperty({ format: 'uuid' }) imageId: string;
  @ApiProperty({ enum: ['PENDING'] }) status: string;
  @ApiProperty({
    description: 'Short lived capability URL; never log or persist.',
  })
  uploadUrl: string;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' } })
  headers: Record<string, string>;
  @ApiProperty({ format: 'date-time' }) expiresAt: string;
}
