import { ApiProperty } from '@nestjs/swagger';
import type { GrammarTheoryBlock } from '../../../infrastructure/database/schema/grammar-point-sections.schema.js';

export class GrammarLessonPointDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  pattern!: string;

  @ApiProperty()
  explanation!: string;

  @ApiProperty({ minimum: 0 })
  orderIndex!: number;
}

export class GrammarPointSectionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ minimum: 1 })
  sectionOrder!: number;

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  theoryContent!: GrammarTheoryBlock[];
}

export class GrammarPointLessonDto {
  @ApiProperty()
  topicSlug!: string;

  @ApiProperty()
  topicTitle!: string;

  @ApiProperty()
  jlptLevel!: string;

  @ApiProperty({ format: 'uuid' })
  stageId!: string;

  @ApiProperty({ minimum: 1 })
  stageNumber!: number;

  @ApiProperty()
  stageTitle!: string;

  @ApiProperty({ type: GrammarLessonPointDto })
  point!: GrammarLessonPointDto;

  @ApiProperty({ type: [GrammarPointSectionDto] })
  sections!: GrammarPointSectionDto[];
}
