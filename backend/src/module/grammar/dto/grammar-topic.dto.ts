import { ApiProperty } from '@nestjs/swagger';

export class GrammarTopicListItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true })
  description!: string | null;

  @ApiProperty()
  category!: string;

  @ApiProperty({ enum: ['N1', 'N2', 'N3', 'N4', 'N5'] })
  jlptLevel!: string;

  @ApiProperty()
  orderIndex!: number;
}

export class GrammarTopicPageDto {
  @ApiProperty({ type: [GrammarTopicListItemDto] })
  items!: GrammarTopicListItemDto[];

  @ApiProperty({ type: [String] })
  categories!: string[];

  @ApiProperty({ example: 30, maximum: 30 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ nullable: true })
  nextCursor!: string | null;
}
