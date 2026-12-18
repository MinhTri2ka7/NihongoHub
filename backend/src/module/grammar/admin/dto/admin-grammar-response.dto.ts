import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AdminContentPageDto } from '../../../../common/dto/admin-content-response.dto.js';
export class AdminGrammarTopicDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty() category: string;
  @ApiProperty() jlptLevel: string;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty() orderIndex: number;
  @ApiPropertyOptional() stageCount?: number;
}
export class AdminGrammarTopicsPageDto extends AdminContentPageDto {
  @ApiProperty({ type: [AdminGrammarTopicDto] }) items: AdminGrammarTopicDto[];
}
export class AdminGrammarStageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
  @ApiProperty() topicId: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty() stageNumber: number;
  @ApiPropertyOptional() pointCount?: number;
  @ApiPropertyOptional() questionCount?: number;
}
export class AdminGrammarStagesPageDto extends AdminContentPageDto {
  @ApiProperty({ type: [AdminGrammarStageDto] }) items: AdminGrammarStageDto[];
}
export class AdminGrammarPointDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
  @ApiProperty() stageId: string;
  @ApiProperty() title: string;
  @ApiProperty() pattern: string;
  @ApiProperty() explanation: string;
  @ApiProperty() orderIndex: number;
}
export class AdminGrammarPointsPageDto extends AdminContentPageDto {
  @ApiProperty({ type: [AdminGrammarPointDto] }) items: AdminGrammarPointDto[];
}
export class AdminGrammarSectionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
  @ApiProperty() grammarPointId: string;
  @ApiProperty() title: string;
  @ApiProperty() sectionOrder: number;
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  theoryContent: object[];
}
export class AdminGrammarSectionsPageDto extends AdminContentPageDto {
  @ApiProperty({ type: [AdminGrammarSectionDto] })
  items: AdminGrammarSectionDto[];
}
export class AdminGrammarQuestionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
  @ApiProperty() stageId: string;
  @ApiProperty() typeKey: string;
  @ApiProperty() prompt: string;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) grammarPointId: string | null;
  @ApiProperty({ type: String, nullable: true }) sectionId: string | null;
  @ApiProperty({ type: String, nullable: true }) context: string | null;
  @ApiProperty({ type: String, nullable: true }) explanation: string | null;
  @ApiProperty() questionOrder: number;
  @ApiPropertyOptional({ type: [String] }) options?: string[];
  @ApiPropertyOptional() correctOption?: number;
  @ApiPropertyOptional({ type: [String] }) items?: string[];
  @ApiPropertyOptional({ type: [String] }) answers?: string[];
}
export class AdminGrammarQuestionsPageDto extends AdminContentPageDto {
  @ApiProperty({ type: [AdminGrammarQuestionDto] })
  items: AdminGrammarQuestionDto[];
}
