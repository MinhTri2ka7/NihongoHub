import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

export class ExplainReaderDto {
  @ApiProperty({ example: '私は学生です。', maxLength: 4000 })
  @IsString()
  @Length(1, 4000)
  @Matches(/\S/)
  text!: string;
}

export class ReaderExampleDto {
  @ApiProperty({ example: '私は先生です。' })
  japanese!: string;

  @ApiProperty({ example: 'Tôi là giáo viên.' })
  translation!: string;
}

export class ReaderExplanationDto {
  @ApiProperty({ example: 'Tôi là học sinh.' })
  translation!: string;

  @ApiProperty({ type: [String], example: ['は đánh dấu chủ đề.'] })
  grammar!: string[];

  @ApiProperty({ type: [ReaderExampleDto] })
  examples!: ReaderExampleDto[];
}
