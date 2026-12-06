import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class DealsQueryDto {
  @IsString()
  @IsNotEmpty({ message: 'Please enter an exact merchant domain or full brand name.' })
  @MaxLength(120)
  merchant!: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    const num = Number(value);
    return Number.isNaN(num) ? value : num;
  })
  @IsNumber({}, { message: 'subtotal must be a valid number.' })
  @Min(0, { message: 'subtotal cannot be negative.' })
  subtotal?: number;
}
