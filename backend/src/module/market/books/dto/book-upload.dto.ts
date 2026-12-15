import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { BOOK_MAX_BYTES } from '../book-upload.constants.js';

export class CreateBookUploadDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  @Matches(/^[^/\\]+\.(pdf|epub|zip)$/i)
  fileName: string;
  @ApiProperty({
    enum: ['application/pdf', 'application/epub+zip', 'application/zip'],
  })
  @IsIn(['application/pdf', 'application/epub+zip', 'application/zip'])
  contentType: string;
  @ApiProperty({ maximum: BOOK_MAX_BYTES })
  @IsInt()
  @Min(1)
  @Max(BOOK_MAX_BYTES)
  sizeBytes: number;
  @ApiProperty({
    description:
      'SHA256 of file size + bounded first/last slices; client resume identity, not server integrity proof.',
  })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  fingerprint: string;
}
export class BookUploadPartDto {
  @ApiProperty() partNumber: number;
  @ApiProperty() sizeBytes: number;
}
export class BookUploadDto {
  @ApiProperty({ format: 'uuid' }) fileId: string;
  @ApiProperty({
    enum: [
      'PENDING',
      'COMPLETING',
      'ABORTING',
      'READY',
      'ABORTED',
      'REJECTED',
      'EXPIRED',
    ],
  })
  status: string;
  @ApiProperty() fileName: string;
  @ApiProperty() contentType: string;
  @ApiProperty() sizeBytes: number;
  @ApiProperty() fingerprint: string;
  @ApiProperty() partSize: number;
  @ApiProperty() partCount: number;
  @ApiProperty({ format: 'date-time' }) expiresAt: string;
  @ApiProperty({ type: [BookUploadPartDto] }) parts: BookUploadPartDto[];
}
export class BookPartUrlDto {
  @ApiProperty() partNumber: number;
  @ApiProperty() uploadUrl: string;
  @ApiProperty({ format: 'date-time' }) expiresAt: string;
}
export class BookDownloadSessionDto {
  @ApiProperty() downloadPath: string;
  @ApiProperty() fileName: string;
  @ApiProperty() sizeBytes: number;
  @ApiProperty() bytesPerSecond: number;
}
