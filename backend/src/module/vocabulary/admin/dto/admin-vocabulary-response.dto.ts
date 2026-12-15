import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AdminContentPageDto,
  AdminWordReferenceDto,
} from '../../../../common/dto/admin-content-response.dto.js';
export class AdminLibraryWordDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
  @ApiProperty() word: string;
  @ApiProperty() reading: string;
  @ApiProperty() meaning: string;
  @ApiProperty({ type: String, nullable: true }) example: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    enum: ['N1', 'N2', 'N3', 'N4', 'N5'],
  })
  level: string | null;
  @ApiProperty({ type: String, nullable: true }) category: string | null;
  @ApiPropertyOptional() stageCount?: number;
  @ApiPropertyOptional() quizCount?: number;
}
export class AdminLibraryWordsPageDto extends AdminContentPageDto {
  @ApiProperty({ type: [AdminLibraryWordDto] }) items: AdminLibraryWordDto[];
}
export class AdminVocabularyTopicDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty() orderIndex: number;
  @ApiProperty({ enum: ['draft', 'published'] }) status: string;
  @ApiPropertyOptional() stageCount?: number;
}
export class AdminVocabularyTopicsPageDto extends AdminContentPageDto {
  @ApiProperty({ type: [AdminVocabularyTopicDto] })
  items: AdminVocabularyTopicDto[];
}
export class AdminVocabularyStageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
  @ApiProperty() topicId: string;
  @ApiProperty() title: string;
  @ApiProperty() level: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty() stageNumber: number;
  @ApiProperty({ enum: ['draft', 'published'] }) status: string;
  @ApiPropertyOptional() wordCount?: number;
  @ApiPropertyOptional({ type: [String] }) wordIds?: string[];
  @ApiPropertyOptional({ type: [AdminWordReferenceDto] })
  words?: AdminWordReferenceDto[];
}
export class AdminVocabularyStagesPageDto extends AdminContentPageDto {
  @ApiProperty({ type: [AdminVocabularyStageDto] })
  items: AdminVocabularyStageDto[];
}
export class AdminVocabularyImportDto {
  @ApiProperty() importedCount: number;
}
