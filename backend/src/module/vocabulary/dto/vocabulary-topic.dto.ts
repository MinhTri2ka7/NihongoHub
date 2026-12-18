import { ApiProperty } from '@nestjs/swagger';
import { VOCABULARY_LEVELS } from '../vocabulary.constants.js';
import type { VocabularyLevel } from '../vocabulary.constants.js';

export { VOCABULARY_LEVELS } from '../vocabulary.constants.js';
export type { VocabularyLevel } from '../vocabulary.constants.js';
export type VocabularyPracticeStatus = 'completed' | 'active' | 'locked';

export class VocabularyCurrentStageDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ minimum: 1 })
  stageNumber!: number;
}

export class VocabularyPracticeStageDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true })
  description!: string | null;

  @ApiProperty({ enum: VOCABULARY_LEVELS, example: 'N5' })
  level!: VocabularyLevel;

  @ApiProperty({ minimum: 1 })
  stageNumber!: number;

  @ApiProperty({ minimum: 0 })
  wordCount!: number;

  @ApiProperty({ minimum: 0 })
  masteredWords!: number;

  @ApiProperty({ enum: ['completed', 'active', 'locked'] })
  status!: VocabularyPracticeStatus;
}

export class VocabularyTopicDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true })
  description!: string | null;

  @ApiProperty({ type: [String], enum: VOCABULARY_LEVELS })
  levels!: VocabularyLevel[];

  @ApiProperty({ minimum: 0 })
  practiceStageCount!: number;

  @ApiProperty({ minimum: 0 })
  wordCount!: number;

  @ApiProperty({ minimum: 0 })
  masteredWords!: number;

  @ApiProperty()
  isEnrolled!: boolean;

  @ApiProperty({ type: VocabularyCurrentStageDto, nullable: true })
  currentStage!: VocabularyCurrentStageDto | null;
}

export class VocabularyTopicPageDto {
  @ApiProperty({ type: [VocabularyTopicDto] })
  items!: VocabularyTopicDto[];

  @ApiProperty({ example: 30, maximum: 30 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({
    nullable: true,
    example: 'eyJ2IjoxLCJraW5kIjoidG9waWMiLC4uLn0',
  })
  nextCursor!: string | null;
}

export class VocabularyPracticeStagePageDto {
  @ApiProperty({ type: [VocabularyPracticeStageDto] })
  items!: VocabularyPracticeStageDto[];

  @ApiProperty({ example: 30, maximum: 30 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({
    nullable: true,
    example: 'eyJ2IjoxLCJraW5kIjoic3RhZ2UiLC4uLn0',
  })
  nextCursor!: string | null;
}

export class VocabularyTopicDetailDto extends VocabularyTopicDto {
  @ApiProperty({ type: VocabularyPracticeStagePageDto })
  stages!: VocabularyPracticeStagePageDto;
}

export class VocabularyTopicListResponseDto extends VocabularyTopicPageDto {}

export class VocabularyTopicEnrollmentDto {
  @ApiProperty()
  slug!: string;

  @ApiProperty({ example: true })
  isEnrolled!: true;

  @ApiProperty({ type: VocabularyCurrentStageDto, nullable: true })
  currentStage!: VocabularyCurrentStageDto | null;
}
