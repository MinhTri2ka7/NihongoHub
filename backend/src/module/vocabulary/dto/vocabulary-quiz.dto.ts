import { ApiProperty } from '@nestjs/swagger';

export class VocabularyQuizDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true })
  description!: string | null;

  @ApiProperty({ nullable: true })
  category!: string | null;

  @ApiProperty({
    type: [String],
    enum: ['N1', 'N2', 'N3', 'N4', 'N5'],
    example: ['N4', 'N5'],
  })
  levels!: string[];

  @ApiProperty({ minimum: 0 })
  wordCount!: number;
}

export class VocabularyQuizListDto {
  @ApiProperty({ type: [VocabularyQuizDto] })
  items!: VocabularyQuizDto[];

  @ApiProperty({ example: 30, maximum: 30 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ nullable: true })
  nextCursor!: string | null;
}

export class VocabularyQuizWordDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  word!: string;

  @ApiProperty()
  reading!: string;

  @ApiProperty()
  meaning!: string;

  @ApiProperty({ nullable: true })
  example!: string | null;
}

export class VocabularyQuizWordsDto {
  @ApiProperty({ format: 'uuid' })
  quizId!: string;

  @ApiProperty({ type: [VocabularyQuizWordDto] })
  items!: VocabularyQuizWordDto[];
}
