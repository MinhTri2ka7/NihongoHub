import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class CreateWalletTopupDto {
  @ApiProperty({ minimum: 1, maximum: 2147483647, example: 100000 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  amountVnd!: number;
}
