import { ApiProperty } from '@nestjs/swagger';

export class CustomQuizDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true })
  description!: string | null;

  @ApiProperty({ nullable: true })
  category!: string | null;

  @ApiProperty({ minimum: 0 })
  questionCount!: number;
}

export class CustomQuizListDto {
  @ApiProperty({ type: [CustomQuizDto] })
  items!: CustomQuizDto[];

  @ApiProperty({ example: 30, maximum: 30 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ nullable: true })
  nextCursor!: string | null;
}

export class CustomQuizOptionDto {
  @ApiProperty({ enum: ['A', 'B', 'C', 'D'] })
  id!: 'A' | 'B' | 'C' | 'D';

  @ApiProperty()
  text!: string;
}

export class CustomQuizQuestionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  prompt!: string;

  @ApiProperty({ type: [CustomQuizOptionDto], minItems: 4, maxItems: 4 })
  options!: CustomQuizOptionDto[];

  @ApiProperty({ enum: ['A', 'B', 'C', 'D'] })
  correctAnswer!: 'A' | 'B' | 'C' | 'D';

  @ApiProperty({ nullable: true })
  explanation!: string | null;
}

export class CustomQuizQuestionsDto {
  @ApiProperty({ format: 'uuid' })
  quizId!: string;

  @ApiProperty({ type: [CustomQuizQuestionDto] })
  items!: CustomQuizQuestionDto[];
}
