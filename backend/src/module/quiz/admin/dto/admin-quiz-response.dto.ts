import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AdminContentPageDto,
  AdminWordReferenceDto,
} from '../../../../common/dto/admin-content-response.dto.js';
export class AdminQuizQuestionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() questionText: string;
  @ApiProperty() optionA: string;
  @ApiProperty() optionB: string;
  @ApiProperty() optionC: string;
  @ApiProperty() optionD: string;
  @ApiProperty() correctAnswer: string;
  @ApiProperty({ type: String, nullable: true }) explanation: string | null;
}
export class AdminQuizDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
  @ApiProperty() title: string;
  @ApiProperty() quizType: string;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: String, nullable: true }) category: string | null;
  @ApiPropertyOptional({ type: [AdminQuizQuestionDto] })
  questions?: AdminQuizQuestionDto[];
  @ApiPropertyOptional({ type: [String] }) wordIds?: string[];
  @ApiPropertyOptional({ type: [AdminWordReferenceDto] })
  words?: AdminWordReferenceDto[];
  @ApiPropertyOptional() questionCount?: number;
  @ApiPropertyOptional() wordCount?: number;
}
export class AdminQuizzesPageDto extends AdminContentPageDto {
  @ApiProperty({ type: [AdminQuizDto] }) items: AdminQuizDto[];
}
