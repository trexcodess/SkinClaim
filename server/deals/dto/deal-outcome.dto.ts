import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export const DEAL_OUTCOMES = ['worked', 'failed', 'expired', 'not_applicable'] as const;
export type DealOutcome = (typeof DEAL_OUTCOMES)[number];

export class DealOutcomeDto {
  @IsString()
  @IsNotEmpty({ message: 'merchant is required.' })
  @MaxLength(120)
  merchant!: string;

  @IsString()
  @IsNotEmpty({ message: 'dealId is required.' })
  @MaxLength(120)
  dealId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  code?: string;

  @IsString()
  @IsIn(DEAL_OUTCOMES, {
    message: 'outcome must be one of: worked, failed, expired, not_applicable.',
  })
  outcome!: DealOutcome;

  @IsOptional()
  @IsNumber()
  @Min(0)
  subtotal?: number;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  notes?: string;
}
