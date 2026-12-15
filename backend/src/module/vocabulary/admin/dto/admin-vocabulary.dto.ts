import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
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
} from 'class-validator';
import { AdminContentVersionDto } from '../../../../common/dto/admin-content.dto.js';

export class SaveVocabularyWordDto extends AdminContentVersionDto {
  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/) word: string;
  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/) reading: string;
  @ApiProperty() @IsString() @Length(1, 2000) @Matches(/\S/) meaning: string;
  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((_o, v) => v !== undefined && v !== null)
  @IsString()
  @MaxLength(4000)
  example?: string | null;
  @ApiPropertyOptional({ enum: ['N1', 'N2', 'N3', 'N4', 'N5'], nullable: true })
  @ValidateIf((_o, v) => v !== undefined && v !== null)
  @IsIn(['N1', 'N2', 'N3', 'N4', 'N5'])
  level?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((_o, v) => v !== undefined && v !== null)
  @IsString()
  @MaxLength(100)
  category?: string | null;
}
export class SaveVocabularyTopicDto extends AdminContentVersionDto {
  @ApiProperty()
  @IsString()
  @Length(1, 100)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug: string;
  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/) name: string;
  @ApiProperty() @IsString() @MaxLength(2000) description: string;
  @ApiProperty() @IsInt() @Min(0) @Max(1000000) orderIndex: number;
  @ApiProperty({ enum: ['draft', 'published'] })
  @IsIn(['draft', 'published'])
  status: string;
}
export class SaveVocabularyStageDto extends AdminContentVersionDto {
  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/) title: string;
  @ApiProperty() @IsString() @MaxLength(2000) description: string;
  @ApiProperty({ enum: ['N1', 'N2', 'N3', 'N4', 'N5'] })
  @IsIn(['N1', 'N2', 'N3', 'N4', 'N5'])
  level: string;
  @ApiProperty() @IsInt() @Min(1) @Max(1000000) stageNumber: number;
  @ApiProperty({ enum: ['draft', 'published'] })
  @IsIn(['draft', 'published'])
  status: string;
  @ApiProperty({ type: [String], maxItems: 1000 })
  @IsArray()
  @ArrayMaxSize(1000)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  wordIds: string[];
}
