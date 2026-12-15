import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { AdminContentVersionDto } from '../../../../common/dto/admin-content.dto.js';

export class AdminQuizQuestionInputDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((_o, v) => v !== undefined)
  @IsUUID()
  id?: string;
  @ApiProperty()
  @IsString()
  @Length(1, 4000)
  @Matches(/\S/)
  questionText: string;
  @ApiProperty() @IsString() @Length(1, 1000) @Matches(/\S/) optionA: string;
  @ApiProperty() @IsString() @Length(1, 1000) @Matches(/\S/) optionB: string;
  @ApiProperty() @IsString() @Length(1, 1000) @Matches(/\S/) optionC: string;
  @ApiProperty() @IsString() @Length(1, 1000) @Matches(/\S/) optionD: string;
  @ApiProperty({ enum: ['A', 'B', 'C', 'D'] })
  @IsIn(['A', 'B', 'C', 'D'])
  correctAnswer: string;
  @ApiProperty() @IsString() @MaxLength(4000) explanation: string;
}
export class SaveAdminQuizDto extends AdminContentVersionDto {
  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/) title: string;
  @ApiProperty() @IsString() @MaxLength(2000) description: string;
  @ApiProperty() @IsString() @MaxLength(100) category: string;
  @ApiProperty({ enum: ['custom', 'vocabulary'] })
  @IsIn(['custom', 'vocabulary'])
  quizType: string;
  @ApiProperty({ enum: ['draft', 'published'] })
  @IsIn(['draft', 'published'])
  status: string;
  @ApiProperty({ type: [AdminQuizQuestionInputDto], maxItems: 200 })
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => AdminQuizQuestionInputDto)
  questions: AdminQuizQuestionInputDto[];
  @ApiProperty({ type: [String], maxItems: 1000 })
  @IsArray()
  @ArrayMaxSize(1000)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  wordIds: string[];
}
