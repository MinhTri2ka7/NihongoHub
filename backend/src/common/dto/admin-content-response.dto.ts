import { ApiProperty } from '@nestjs/swagger';
export class AdminContentPageDto {
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() pageSize: number;
}
export class AdminWordReferenceDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() word: string;
  @ApiProperty() reading: string;
  @ApiProperty() meaning: string;
}
