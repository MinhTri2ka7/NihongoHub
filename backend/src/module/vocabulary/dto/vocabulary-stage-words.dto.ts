import { ApiProperty } from '@nestjs/swagger';
import { VocabularyQuizWordDto } from './vocabulary-quiz.dto.js';

export class VocabularyStageWordsDto {
  @ApiProperty({ format: 'uuid' })
  stageId!: string;
  @ApiProperty()
  title!: string;
  @ApiProperty({ minimum: 0 })
  wordCount!: number;
  @ApiProperty({ type: [VocabularyQuizWordDto] })
  items!: VocabularyQuizWordDto[];
}
