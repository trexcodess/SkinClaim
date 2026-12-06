import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const SKIN_TYPES = ['dry', 'oily', 'combo', 'sensitive'] as const;
export type SkinType = (typeof SKIN_TYPES)[number];

export const PRIMARY_GOALS = ['barrier', 'blemishes', 'tone', 'hydration'] as const;
export type PrimaryGoal = (typeof PRIMARY_GOALS)[number];

export class CheckClaimDto {
  @IsString()
  @IsNotEmpty({ message: 'Please enter a skincare product name.' })
  @MaxLength(160)
  productName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  brand?: string;

  @IsString()
  @IsNotEmpty({ message: 'Please enter a specific skincare claim to verify.' })
  @MaxLength(280)
  claim!: string;

  @IsString()
  @IsIn(SKIN_TYPES, { message: 'skinType must be dry, oily, combo, or sensitive.' })
  skinType!: SkinType;

  @IsString()
  @IsIn(PRIMARY_GOALS, { message: 'primaryGoal must be barrier, blemishes, tone, or hydration.' })
  primaryGoal!: PrimaryGoal;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  ingredientsContext?: string;
}
