import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, ValidateIf } from 'class-validator';

export class CreateVocabularyQuizDto {
  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Matches(/\S/u)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(100)
  category?: string;
}

export class CreatedVocabularyQuizDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty()
  title!: string;
  @ApiProperty({ enum: ['draft'] })
  status!: string;
  @ApiProperty({ enum: ['private'] })
  visibility!: string;
}

export class VocabularyImportResultDto {
  @ApiProperty({ format: 'uuid' })
  quizId!: string;
  @ApiProperty({ minimum: 1, maximum: 500 })
  importedCount!: number;
}
