import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { AdminContentVersionDto } from '../../../../common/dto/admin-content.dto.js';

export class SaveGrammarTopicDto extends AdminContentVersionDto {
  @ApiProperty()
  @IsString()
  @Length(1, 100)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug: string;
  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/) title: string;
  @ApiProperty() @IsString() @MaxLength(2000) description: string;
  @ApiProperty() @IsString() @Length(1, 100) @Matches(/\S/) category: string;
  @ApiProperty({ enum: ['N1', 'N2', 'N3', 'N4', 'N5'] })
  @IsIn(['N1', 'N2', 'N3', 'N4', 'N5'])
  jlptLevel: string;
  @ApiProperty() @IsInt() @Min(0) @Max(1000000) orderIndex: number;
  @ApiProperty({ enum: ['draft', 'published'] })
  @IsIn(['draft', 'published'])
  status: string;
}
export class SaveGrammarStageDto extends AdminContentVersionDto {
  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/) title: string;
  @ApiProperty() @IsString() @MaxLength(2000) description: string;
  @ApiProperty() @IsInt() @Min(1) @Max(1000000) stageNumber: number;
}
export class SaveGrammarPointDto extends AdminContentVersionDto {
  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/) title: string;
  @ApiProperty() @IsString() @Length(1, 2000) @Matches(/\S/) pattern: string;
  @ApiProperty()
  @IsString()
  @Length(1, 10000)
  @Matches(/\S/)
  explanation: string;
  @ApiProperty() @IsInt() @Min(0) @Max(1000000) orderIndex: number;
}
export class GrammarTheoryBlockInputDto {
  @ApiProperty({ enum: ['text', 'pattern', 'example'] })
  @IsIn(['text', 'pattern', 'example'])
  type: string;
  @ApiPropertyOptional()
  @ValidateIf((o) => o.type === 'text')
  @IsString()
  @Length(1, 10000)
  @Matches(/\S/)
  text?: string;
  @ApiPropertyOptional()
  @ValidateIf((o) => o.type === 'pattern')
  @IsString()
  @Length(1, 2000)
  @Matches(/\S/)
  pattern?: string;
  @ApiPropertyOptional()
  @ValidateIf((_o, v) => v !== undefined)
  @IsString()
  @MaxLength(2000)
  note?: string;
  @ApiPropertyOptional()
  @ValidateIf((o) => o.type === 'example')
  @IsString()
  @Length(1, 2000)
  @Matches(/\S/)
  japanese?: string;
  @ApiPropertyOptional()
  @ValidateIf((o) => o.type === 'example')
  @IsString()
  @MaxLength(2000)
  reading?: string;
  @ApiPropertyOptional()
  @ValidateIf((o) => o.type === 'example')
  @IsString()
  @Length(1, 2000)
  @Matches(/\S/)
  meaning?: string;
}
export class SaveGrammarSectionDto extends AdminContentVersionDto {
  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/) title: string;
  @ApiProperty() @IsInt() @Min(1) @Max(1000000) sectionOrder: number;
  @ApiProperty({ type: [GrammarTheoryBlockInputDto], maxItems: 100 })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => GrammarTheoryBlockInputDto)
  theoryContent: GrammarTheoryBlockInputDto[];
}
export class SaveGrammarQuestionDto extends AdminContentVersionDto {
  @ApiPropertyOptional({ nullable: true, format: 'uuid' })
  @ValidateIf((_o, v) => v !== undefined && v !== null)
  @IsUUID()
  grammarPointId?: string | null;
  @ApiPropertyOptional({ nullable: true, format: 'uuid' })
  @ValidateIf((_o, v) => v !== undefined && v !== null)
  @IsUUID()
  sectionId?: string | null;
  @ApiProperty({
    enum: [
      'CHOOSE_PATTERN',
      'DIALOGUE_GAP',
      'REORDER_SENTENCE',
      'REWRITE_SENTENCE',
    ],
  })
  @IsIn([
    'CHOOSE_PATTERN',
    'DIALOGUE_GAP',
    'REORDER_SENTENCE',
    'REWRITE_SENTENCE',
  ])
  typeKey: string;
  @ApiProperty() @IsString() @Length(1, 4000) @Matches(/\S/) prompt: string;
  @ApiProperty() @IsString() @MaxLength(4000) context: string;
  @ApiProperty() @IsString() @MaxLength(10000) explanation: string;
  @ApiProperty() @IsInt() @Min(1) @Max(1000000) questionOrder: number;
  @ApiProperty({ enum: ['draft', 'published'] })
  @IsIn(['draft', 'published'])
  status: string;
  @ApiProperty({ type: [String], maxItems: 6 })
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @Length(1, 1000, { each: true })
  options: string[];
  @ApiProperty() @IsInt() @Min(0) @Max(5) correctOption: number;
  @ApiProperty({ type: [String], maxItems: 30 })
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @Length(1, 500, { each: true })
  items: string[];
  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 2000, { each: true })
  answers: string[];
}
