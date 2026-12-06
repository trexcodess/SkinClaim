import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const SKIN_TYPES = ['dry', 'oily', 'combo', 'sensitive'] as const;
export type SkinType = (typeof SKIN_TYPES)[number];

export const BLEMISH_TYPES = [
  'whiteheads',
  'blackheads',
  'inflamed_pimples',
  'dark_marks',
  'prevention',
] as const;
export type BlemishType = (typeof BLEMISH_TYPES)[number];

export const PRODUCT_CATEGORIES = [
  'cleanser',
  'exfoliant',
  'serum',
  'moisturizer',
  'sunscreen',
  'spot_patch',
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRIMARY_GOALS = ['barrier', 'blemishes', 'tone', 'hydration'] as const;
export type PrimaryGoal = (typeof PRIMARY_GOALS)[number];

export class ConsultCategoryDto {
  @IsString()
  @IsIn(SKIN_TYPES, { message: 'skinType must be dry, oily, combo, or sensitive.' })
  skinType!: SkinType;

  @IsString()
  @IsIn(BLEMISH_TYPES, {
    message:
      'blemishType must be whiteheads, blackheads, inflamed_pimples, dark_marks, or prevention.',
  })
  blemishType!: BlemishType;

  @IsString()
  @IsIn(PRODUCT_CATEGORIES, {
    message:
      'category must be cleanser, exfoliant, serum, moisturizer, sunscreen, or spot_patch.',
  })
  category!: ProductCategory;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  question?: string;
}

export class AskQuestionDto {
  @IsString()
  @IsNotEmpty({ message: 'Type a skincare question to ask.' })
  @MaxLength(320)
  question!: string;

  @IsString()
  @IsIn(SKIN_TYPES, { message: 'skinType must be dry, oily, combo, or sensitive.' })
  skinType!: SkinType;

  @IsString()
  @IsIn(BLEMISH_TYPES, {
    message:
      'blemishType must be whiteheads, blackheads, inflamed_pimples, dark_marks, or prevention.',
  })
  blemishType!: BlemishType;

  @IsString()
  @IsIn(PRODUCT_CATEGORIES, {
    message:
      'category must be cleanser, exfoliant, serum, moisturizer, sunscreen, or spot_patch.',
  })
  category!: ProductCategory;
}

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

  @IsOptional()
  @IsString()
  @IsIn(BLEMISH_TYPES, {
    message:
      'blemishType must be whiteheads, blackheads, inflamed_pimples, dark_marks, or prevention.',
  })
  blemishType?: BlemishType;

  @IsOptional()
  @IsString()
  @IsIn(PRODUCT_CATEGORIES, {
    message:
      'category must be cleanser, exfoliant, serum, moisturizer, sunscreen, or spot_patch.',
  })
  category?: ProductCategory;

  @IsOptional()
  @IsString()
  @IsIn(PRIMARY_GOALS, { message: 'primaryGoal must be barrier, blemishes, tone, or hydration.' })
  primaryGoal?: PrimaryGoal;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  ingredientsContext?: string;
}
