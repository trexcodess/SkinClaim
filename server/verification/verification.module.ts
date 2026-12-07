import {
  Body,
  Controller,
  Inject,
  Injectable,
  Logger,
  Module,
  Post,
  ValidationPipe,
} from '@nestjs/common';
import { AppConfigService } from '../config/config.module.ts';
import { ApiLoggerService } from '../common/logger/api-logger.module.ts';
import { McpClientModule, McpClientService } from '../mcp/mcp-client.module.ts';
import {
  AskQuestionDto,
  BlemishType,
  CheckClaimDto,
  ConsultCategoryDto,
  PrimaryGoal,
  ProductCategory,
  SkinType,
} from './dto/check-claim.dto.ts';

export type VerificationStatus =
  | 'verified'
  | 'conditional'
  | 'unsupported'
  | 'pending'
  | 'not_covered'
  | 'rate_capped'
  | 'rate_limited';

export type TruthHonestState =
  | 'ok'
  | 'rate_capped'
  | 'rate_limited'
  | 'pending'
  | 'not_covered';

export interface EvidenceSource {
  title: string;
  authority?: string;
  year?: string;
}

export interface CategoryConsultResult {
  honestState: TruthHonestState;
  retryAfterSeconds?: number;
  stateNotice?: string;
  dataSource: 'live_mcp' | 'sample_preview';
  skinProfile: {
    skinType: SkinType;
    blemishType: BlemishType;
    category: ProductCategory;
  };
  headline: string;
  whatActuallyMatters: string[];
  lookForIngredients: Array<{ ingredient: string; why: string }>;
  skipOrWatchOut: Array<{ label: string; why: string }>;
  poreClogRisk: string;
  teenRoutineTip: string;
  groundedFacts: string[];
  checkedAt: string;
  mcpMeta: {
    endpoint: string;
    scope: 'fact_checking';
    toolsUsed: string[];
    isSamplePreview: boolean;
    notice?: string;
  };
}

export interface AskQuestionResult {
  honestState: TruthHonestState;
  retryAfterSeconds?: number;
  stateNotice?: string;
  dataSource: 'live_mcp' | 'sample_preview';
  question: string;
  skinProfile: {
    skinType: SkinType;
    blemishType: BlemishType;
    category: ProductCategory;
  };
  answerTitle: string;
  directAnswer: string;
  keyTakeaways: string[];
  watchOuts: string[];
  confidenceLabel: 'Grounded Science' | 'Needs More Context' | 'Service Throttled';
  checkedAt: string;
  mcpMeta: {
    endpoint: string;
    scope: 'fact_checking';
    toolsUsed: string[];
    isSamplePreview: boolean;
    notice?: string;
  };
}

export interface VerificationVerdict {
  honestState: TruthHonestState;
  retryAfterSeconds?: number;
  stateNotice?: string;
  dataSource: 'live_mcp' | 'sample_preview';
  verificationStatus: VerificationStatus;
  statusLabel: string;
  summary: string;
  productName: string;
  brand: string;
  claim: string;
  skinProfile: {
    skinType: SkinType;
    blemishType: BlemishType;
    category: ProductCategory;
    primaryGoal: PrimaryGoal;
  };
  scopeConditions: string[];
  caveatsAndDisqualifiers: string[];
  skinProfileFitNotes: string[];
  activePairingGuidance: string | null;
  evidenceSources: EvidenceSource[];
  checkedAt: string;
  mcpMeta: {
    endpoint: string;
    scope: 'fact_checking';
    toolUsed: string;
    toolsUsed: string[];
    isSamplePreview: boolean;
    notice?: string;
  };
}

interface SampleClaimRecord {
  matchProductKeywords: string[];
  matchClaimKeywords: string[];
  productName: string;
  brand: string;
  status: VerificationStatus;
  statusLabel: string;
  summary: string;
  scopeConditions: string[];
  caveatsAndDisqualifiers: string[];
  activePairingGuidance: string | null;
  fitBySkinType: Partial<Record<SkinType, string>>;
  fitByBlemishType: Partial<Record<BlemishType, string>>;
  evidenceSources: EvidenceSource[];
}

const SAMPLE_CLAIMS_KB: SampleClaimRecord[] = [
  {
    matchProductKeywords: ['cerave', 'moisturizing cream', 'ceramide'],
    matchClaimKeywords: ['barrier', 'compromised', 'eczema', 'non-comedogenic', 'ceramide', 'dry'],
    productName: 'CeraVe Moisturizing Cream',
    brand: 'CeraVe',
    status: 'verified',
    statusLabel: 'Verified — Solid Everyday Barrier Pick',
    summary:
      'Packed with ceramides (NP, AP, EOP), cholesterol, and petrolatum in a fragrance-free base. Really good at calming dry, flaky, or over-exfoliated skin without stinging.',
    scopeConditions: [
      'Fragrance-free formula lowers sting and allergy risk on stressed skin.',
      'Locks in hydration best when smoothed onto slightly damp skin after washing.',
      'Checked only on skincare facts—discounts or store promos never change this verdict.',
    ],
    caveatsAndDisqualifiers: [
      'Rich petrolatum base can feel heavy or greasy on very oily skin in hot/humid weather.',
      'Won’t actively unclog pores or clear breakouts on its own.',
    ],
    activePairingGuidance:
      'Awesome buffer moisturizer on nights you use benzoyl peroxide, adapalene, or salicylic acid.',
    fitBySkinType: {
      dry: 'Great match for dry skin: stops tight, flaky patches fast.',
      oily: 'A bit thick for all-over oily skin—use a tiny pea-sized amount only on dry spots.',
      combo: 'Use on dry cheeks and keep your shiny T-zone lighter.',
      sensitive: 'Super gentle, fragrance-free pick when your skin feels raw or stinging.',
    },
    fitByBlemishType: {
      whiteheads: 'Stick to a light gel moisturizer if rich creams tend to give you tiny white bumps.',
      blackheads: 'Does not clear blackheads—pair with a gentle BHA wash or leave-on on nose/chin.',
      inflamed_pimples: 'Helps calm peeling caused by acne spot treatments, though it doesn’t treat pimples directly.',
      dark_marks: 'Keeps skin calm while fading marks, just remember daily SPF so spots don’t darken.',
      prevention: 'Reliable everyday barrier base when paired with gentle cleansing.',
    },
    evidenceSources: [
      { title: 'Ceramide-dominant moisturizers in barrier recovery', authority: 'Journal of Clinical & Aesthetic Dermatology', year: '2023' },
      { title: 'National Eczema Association Ingredient Review', authority: 'NEA Registry', year: '2024' },
    ],
  },
  {
    matchProductKeywords: ['paula', 'bha', 'salicylic', '2% bha'],
    matchClaimKeywords: ['exfoliant', 'daily', 'gentle', 'pore', 'blemish', 'blackhead', 'salicylic'],
    productName: "Paula's Choice 2% BHA Liquid Exfoliant",
    brand: "Paula's Choice",
    status: 'conditional',
    statusLabel: 'Works With Limits — Don’t Overdo Daily Use',
    summary:
      '2% salicylic acid (BHA) gets inside oily pores to clear blackheads and tiny bumps. Calling it a "gentle daily exfoliant" is only true for tough oily skin—teens with dry or sensitive skin often get peeling if they use it every single day.',
    scopeConditions: [
      '2% salicylic acid dissolves oil buildup inside pores better than physical scrubs.',
      'Fragrance-free with green tea extract to help keep surface redness down.',
    ],
    caveatsAndDisqualifiers: [
      'Using it twice a day or daily on sensitive/dry skin can wreck your moisture barrier and cause more breakouts.',
      'Start 2–3 nights a week and see how your skin feels before stepping up.',
      'Skip if you are allergic to aspirin / salicylates.',
    ],
    activePairingGuidance:
      'Do not stack in the same routine with adapalene (Differin), retinol, benzoyl peroxide, or strong glycolic peels—alternate nights.',
    fitBySkinType: {
      dry: 'Easy to over-dry here—use 1–2 nights a week max and follow with moisturizer.',
      oily: 'Strong fit for oily skin: start 3 nights a week and adjust up only if zero tightness.',
      combo: 'Swipe only on your oily T-zone (nose, forehead, chin) and skip dry cheeks.',
      sensitive: 'Not a daily pick for sensitive skin—use 1–2 nights weekly over a light serum or stick to a rinse-off cleanser.',
    },
    fitByBlemishType: {
      whiteheads: 'Great at loosening trapped oil plugs that turn into whiteheads.',
      blackheads: 'Top-tier ingredient for stubborn nose and chin blackheads.',
      inflamed_pimples: 'Helps prevent new clogs, though benzoyl peroxide or hydrocolloid patches work faster on red swollen pimples.',
      dark_marks: 'Modest help on fresh post-blemish roughness; pair with daily sunscreen for flat dark marks.',
      prevention: '2 nights a week keeps pores clear without over-stripping.',
    },
    evidenceSources: [
      { title: 'Salicylic acid 2% leave-on efficacy in comedonal acne', authority: 'Dermatologic Therapy', year: '2022' },
      { title: 'pH and irritation thresholds of beta-hydroxy acids', authority: 'Cosmetic Ingredient Review', year: '2023' },
    ],
  },
  {
    matchProductKeywords: ['cicaplast', 'la roche', 'baume b5', 'panthenol'],
    matchClaimKeywords: ['barrier', 'soothing', 'repair', 'sensitive', 'redness', 'compromised', 'cica'],
    productName: 'La Roche-Posay Cicaplast Baume B5+',
    brand: 'La Roche-Posay',
    status: 'verified',
    statusLabel: 'Verified — Fast Soothing Balm for Stressed Skin',
    summary:
      'Uses 5% panthenol (vitamin B5) and madecassoside in a fragrance-free balm to calm stinging, redness, and flaky patches after harsh acne products or cold weather.',
    scopeConditions: [
      '5% panthenol pulls moisture in while calming irritated skin.',
      'Zero added fragrance or drying alcohols.',
    ],
    caveatsAndDisqualifiers: [
      'Contains rich shea butter—can feel heavy if slathered all over oily, acne-prone skin every night.',
      'Can leave a slight white cast until warmed between your fingers.',
    ],
    activePairingGuidance:
      'Best on rest nights between acne actives or dabbed only on dry, flaking pimple spots.',
    fitBySkinType: {
      dry: 'Awesome overnight lock-in layer for dry or windburned skin.',
      oily: 'Use just as a targeted soothing dab on irritated areas, not full-face.',
      combo: 'Great on dry patches; keep off shiny T-zone areas.',
      sensitive: 'One of the gentlest recovery balms for reactive skin.',
    },
    fitByBlemishType: {
      whiteheads: 'Keep application thin or spot-only so rich shea butter doesn’t trap oil.',
      blackheads: 'Spot-use only around dry nostrils/chin rather than full-face.',
      inflamed_pimples: 'Calms red, flaky skin around healing pimples (pair with hydrocolloid patches on active spots).',
      dark_marks: 'Reduces surface redness; use SPF 30+ by day for lingering brown marks.',
      prevention: 'Keep in your drawer as a rescue balm if a new active stings.',
    },
    evidenceSources: [
      { title: 'Panthenol 5% and madecassoside in epidermal recovery', authority: 'JEADV Clinical Study', year: '2023' },
    ],
  },
  {
    matchProductKeywords: ['ordinary', 'niacinamide', 'zinc'],
    matchClaimKeywords: ['pore', 'blemish', 'oil', 'tone', 'gentle', 'barrier', 'dark spot'],
    productName: 'The Ordinary Niacinamide 10% + Zinc 1%',
    brand: 'The Ordinary',
    status: 'conditional',
    statusLabel: 'Works With Limits — 10% Can Sting Sensitive Skin',
    summary:
      'Niacinamide helps balance oil and calm uneven tone, and most clinical studies show the sweet spot is 2%–5%. At 10%, it cuts shine well for oily skin, but can tingle, flush, or pill on sensitive or compromised skin.',
    scopeConditions: [
      'Niacinamide is proven at 2%–5% for barrier lipids and post-blemish marks.',
      'Zinc PCA helps tame midday shine without harsh drying alcohols.',
    ],
    caveatsAndDisqualifiers: [
      '10% is double the gentle study range—skip or dilute with moisturizer if your skin burns.',
      'No serum can physically shrink pore size permanently; it only keeps oil calmer so pores look cleaner.',
    ],
    activePairingGuidance:
      'Check if your moisturizer or sunscreen already has niacinamide so you aren’t accidentally doubling up.',
    fitBySkinType: {
      dry: 'Can feel tacky or tight on dry skin—a 4%–5% niacinamide cream is usually comfier.',
      oily: 'Solid shine-control pick for resilient oily skin (2–3 drops is plenty).',
      combo: 'Apply mostly to your oily T-zone.',
      sensitive: 'High chance of stinging at 10%—patch-test on your jawline first.',
    },
    fitByBlemishType: {
      whiteheads: 'Helps regulate oiliness, though BHA or adapalene clears clogs more directly.',
      blackheads: 'Controls surface shine; pair with salicylic acid for deep pore plugs.',
      inflamed_pimples: 'Mild calming effect; avoid putting 10% straight onto picked or raw pimples.',
      dark_marks: 'Helpful sidekick to sunscreen for fading flat post-pimple marks over 6–10 weeks.',
      prevention: 'A few drops help balance T-zone oiliness.',
    },
    evidenceSources: [
      { title: 'Topical niacinamide dose-response on sebum and barrier function', authority: 'International Journal of Cosmetic Science', year: '2022' },
    ],
  },
  {
    matchProductKeywords: ['overnight scar', 'miracle', 'poreless', 'botox in a bottle', 'erase deep'],
    matchClaimKeywords: ['overnight', 'erase', 'permanent', '100%', 'replaces tretinoin', 'botox'],
    productName: 'Overnight Miracle Claim',
    brand: 'Marketing Claim Check',
    status: 'unsupported',
    statusLabel: 'Not Backed — Overhyped Marketing Claim',
    summary:
      'No store-bought cream or serum can erase deep acne scars overnight or permanently delete pores. Skin cells turn over over weeks, so big overnight promises are red-flag hype.',
    scopeConditions: [
      'Real skincare fades post-blemish marks gradually over 6–12 weeks with steady care + sunscreen.',
    ],
    caveatsAndDisqualifiers: [
      'Words like "100% poreless" or "erase scars overnight" are marketing hype, not science.',
    ],
    activePairingGuidance:
      'Stick to 1 proven active at a time (like salicylic acid, benzoyl peroxide, or adapalene) plus moisturizer and SPF.',
    fitBySkinType: {
      dry: 'Skip harsh "overnight peel" promises that strip dry skin.',
      oily: 'Pore size is mostly genetics—gentle oil control keeps them looking clear without harsh scrubs.',
      combo: 'Pick steady, simple basics over viral quick fixes.',
      sensitive: 'Harsh overnight gimmicks often pack fragrance or strong acids that trigger flare-ups.',
    },
    fitByBlemishType: {
      whiteheads: 'Steady gentle unclogging beats aggressive overnight scrubs.',
      blackheads: 'Use 2% BHA consistently 2–3x a week instead of pore-ripping strips.',
      inflamed_pimples: 'Use a hydrocolloid patch or 2.5% benzoyl peroxide rather than toothpaste or harsh peels.',
      dark_marks: 'Daily SPF 30+ prevents marks from getting darker while niacinamide/azelaic acid fades them slowly.',
      prevention: 'Simple cleanser + moisturizer + SPF beats complicated 10-step hype.',
    },
    evidenceSources: [
      { title: 'Cosmetic vs. Drug Claim Substantiation Standards', authority: 'US FDA Guidance', year: '2024' },
    ],
  },
  {
    matchProductKeywords: ['peptid', 'exosome', 'growth factor', 'stem cell'],
    matchClaimKeywords: ['exosome', 'cellular reprogramming', 'pending', 'stem cell'],
    productName: 'Trending Peptide / Exosome Serum',
    brand: 'Clinical Formula',
    status: 'pending',
    statusLabel: 'Pending — Still Being Tested by Scientists',
    summary:
      'Early lab tests exist for exosomes and trendy growth complexes, but solid independent teen/adult human trials proving they work better than classic moisturizers or proven acne actives are still pending.',
    scopeConditions: [
      'The hydrating base (glycerin, hyaluronic acid) still gives nice surface moisture right away.',
      'Big "cellular reprogramming" promises do not have settled proof yet.',
    ],
    caveatsAndDisqualifiers: [
      'Expensive buzzword serums usually aren’t worth it for teen skin compared to simple proven ingredients.',
    ],
    activePairingGuidance:
      'Keep away from low-pH acids if you decide to try a peptide serum.',
    fitBySkinType: {
      dry: 'Hydrating base feels nice, though a basic ceramide moisturizer does more for less money.',
      oily: 'Check that the base is light and oil-free.',
      combo: 'Usually comfortable if fragrance-free.',
      sensitive: 'Watch out for added plant oils or perfume.',
    },
    fitByBlemishType: {
      whiteheads: 'Not an acne-clearing ingredient.',
      blackheads: 'Won’t unclog blackheads.',
      inflamed_pimples: 'Doesn’t treat red breakouts.',
      dark_marks: 'Less proven than azelaic acid, niacinamide, or daily SPF.',
      prevention: 'Optional nice-to-have hydration, not an essential.',
    },
    evidenceSources: [
      { title: 'Evidence gaps in cosmetic exosome permeation and stability', authority: 'Journal of Cosmetic Dermatology', year: '2025' },
    ],
  },
];

const CATEGORY_GUIDE: Record<
  ProductCategory,
  {
    title: string;
    matters: string[];
    lookFor: Array<{ ingredient: string; why: string }>;
    skip: Array<{ label: string; why: string }>;
    poreRisk: string;
  }
> = {
  cleanser: {
    title: 'Choosing a Facial Cleanser',
    matters: [
      'A cleanser only stays on your face for 30–60 seconds—its #1 job is removing oil, sweat, and sunscreen WITHOUT leaving your skin feeling tight or squeaky.',
      'Sulfate-free, pH-balanced (~5.0–5.5) gel or lotion textures protect your skin barrier better than foaming bar soaps.',
      'Medicated washes (salicylic acid or benzoyl peroxide) only work if you let the lather sit gently for 30–60 seconds before rinsing.',
    ],
    lookFor: [
      { ingredient: 'Glycerin or Panthenol', why: 'Keeps skin soft so washing doesn’t trigger rebound oiliness.' },
      { ingredient: 'Salicylic Acid 0.5%–2% (wash)', why: 'Gentle rinse-off unclogger for blackheads and whiteheads.' },
      { ingredient: 'Benzoyl Peroxide 2.5%–4% (wash)', why: 'Targets acne bacteria on red pimples with less dryness than 10%.' },
    ],
    skip: [
      { label: 'Walnut / apricot grit scrubs', why: 'Scratchy grains irritate red pimples and worsen dark marks.' },
      { label: 'Heavy perfume or menthol tingle', why: '"Cooling" sting usually means irritation, not deep cleaning.' },
    ],
    poreRisk: 'Cleansers rinse off quickly, so texture matters most—avoid heavy waxy balms if you don’t wear waterproof makeup.',
  },
  exfoliant: {
    title: 'Choosing an Exfoliant or Toner',
    matters: [
      'Chemical exfoliants (like BHA/salicylic acid) clear pores more evenly and gently than rough physical scrubs.',
      'Frequency matters way more than high % strength: 2–3 nights a week beats daily burning.',
      'Leave-on acids should NOT be layered on the same night as retinol/adapalene or benzoyl peroxide.',
    ],
    lookFor: [
      { ingredient: 'Salicylic Acid (BHA) 1%–2%', why: 'Oil-soluble—travels inside pores to loosen clogs and blackheads.' },
      { ingredient: 'PHA (Gluconolactone) or Mandelic Acid', why: 'Larger, slower-absorbing acids for sensitive or dry teen skin.' },
      { ingredient: 'Allantoin / Green Tea', why: 'Calms surface redness while exfoliating.' },
    ],
    skip: [
      { label: 'High alcohol astringent toners', why: 'SD alcohol strips your barrier and makes oily skin pump out more oil.' },
      { label: '15%–30% viral peel masks', why: 'Easy way to burn sensitive or deeper skin tones and trigger dark marks.' },
    ],
    poreRisk: 'Water-light liquid exfoliants have near-zero pore-clogging risk, though overusing them causes barrier flaking.',
  },
  serum: {
    title: 'Choosing a Serum or Spot Treatment',
    matters: [
      'One focused treatment ingredient beats a crowded shelf of 5 layered serums.',
      'Watch percentage hype: 4%–5% niacinamide works just as well as 10% with far less stinging, and 2.5% benzoyl peroxide clears pimples as well as 10% with less peeling.',
      'Look at the full base—silicone/water serums feel lighter than plant-oil serums on breakout-prone skin.',
    ],
    lookFor: [
      { ingredient: 'Azelaic Acid 10%', why: 'Calms red bumps AND fades flat post-pimple dark marks gently.' },
      { ingredient: 'Niacinamide 2%–5%', why: 'Balances T-zone shine and strengthens barrier without heavy oil.' },
      { ingredient: 'Adapalene 0.1% (PM gel)', why: 'Gold-standard OTC retinoid for preventing clogged pores (start 2–3x/wk).' },
    ],
    skip: [
      { label: 'Essential-oil "natural acne drops"', why: 'Tea tree/lavender straight or high-dose can burn and sensitize teen skin.' },
      { label: '10% benzoyl peroxide leave-ons', why: 'Bleaches pillowcases and peels skin fast without beating 2.5%.' },
    ],
    poreRisk: 'Avoid coconut oil, cocoa butter, or heavy isopropyl myristate in leave-on facial serums if you get whiteheads.',
  },
  moisturizer: {
    title: 'Choosing a Facial Moisturizer',
    matters: [
      'Even oily, breakout-prone teen skin needs moisturizer—skipping moisturizer makes skin dry, irritated, and way less tolerant of acne treatments.',
      'Texture match is everything: oil-free gel-creams for oily/T-zone skin, ceramide lotions/creams for dry or sensitive skin.',
      '"Non-comedogenic" is helpful, not regulated—checking for light gel bases and zero heavy waxes matters more.',
    ],
    lookFor: [
      { ingredient: 'Ceramides + Cholesterol', why: 'Rebuilds the skin barrier when acne creams make you peel.' },
      { ingredient: 'Glycerin + Hyaluronic Acid', why: 'Weightless water-binding hydration that doesn’t feel greasy.' },
      { ingredient: 'Squalane (light) or Dimethicone', why: 'Smooths dryness cleanly without heavy butteriness.' },
    ],
    skip: [
      { label: 'Heavy body lotions on your face', why: 'Body creams often pack thick waxes and fragrance that clog facial pores.' },
      { label: 'Strong synthetic perfume', why: 'Top trigger for stinging around the nose and cheeks.' },
    ],
    poreRisk: 'Gel and fluid lotions are safest for whiteheads/blackheads; save thick shea/petrolatum balms for dry cheeks or rescue nights.',
  },
  sunscreen: {
    title: 'Choosing a Daily Facial Sunscreen',
    matters: [
      'Sunscreen is the #1 secret for fading flat dark/red post-pimple marks—UV light locks those marks in longer.',
      'Pick SPF 30+ Broad Spectrum in a finish you will actually wear every morning without hating how it feels.',
      'Acne ingredients (like BHA, AHA, and adapalene) make fresh skin cells extra sun-sensitive.',
    ],
    lookFor: [
      { ingredient: 'Broad Spectrum SPF 30–50', why: 'Blocks both UVA (dark marks) and UVB (sunburn).' },
      { ingredient: 'Zinc Oxide (or invisible fluid filters)', why: 'Zinc is naturally calming on red, sensitive breakouts.' },
      { ingredient: 'Niacinamide or Silica finish', why: 'Helps keep midday shine matte on oily/combo skin.' },
    ],
    skip: [
      { label: 'Heavy waterproof beach body sunscreen on face', why: 'Thick oily body formulas often feel sticky and trap sweat.' },
      { label: 'SPF 15 makeup alone', why: 'Nobody wears enough foundation to get real SPF protection.' },
    ],
    poreRisk: 'Look for "fluid", "gel", or "matte" facial SPFs if oily; mineral zinc fluids work well if chemical filters sting your eyes.',
  },
  spot_patch: {
    title: 'Choosing Spot Patches & Pimple Stickers',
    matters: [
      'Plain hydrocolloid patches absorb fluid from whiteheads that have a visible head AND stop fingers from picking (which causes dark marks).',
      'Plain patches work by keeping the spot moist and covered—they do NOT need fancy neon dyes or fragrance.',
      'Microneedle patches can help early deep bumps, while regular hydrocolloid works best once a spot is near the surface.',
    ],
    lookFor: [
      { ingredient: '100% Medical-Grade Hydrocolloid', why: 'Pulls out fluid gently overnight and blocks picking.' },
      { ingredient: 'Ultra-thin beveled edge', why: 'Stays stuck cleanly on curved spots like your chin or nose.' },
      { ingredient: 'Optional low-dose Cica / Niacinamide', why: 'Gentle surface soothing if your skin isn’t sensitive to adhesives.' },
    ],
    skip: [
      { label: 'Putting patches over heavy balm or oil', why: 'They won’t stick—apply to clean, dry skin first, then moisturize around them.' },
      { label: 'High-strength acid patches on sensitive skin', why: 'Trapping strong salicylic acid under adhesive tape can leave a flat red burn mark.' },
    ],
    poreRisk: 'Zero pore-clogging risk—just peel off gently after 6–8 hours so you don’t tug fresh skin.',
  },
};

const BLEMISH_FOCUS: Record<BlemishType, { label: string; extraMatter: string; tip: string }> = {
  whiteheads: {
    label: 'Whiteheads / Clogged Pores',
    extraMatter: 'Look for lightweight, oil-free bases and pore-unclogging actives (like BHA 0.5%–2% or adapalene) instead of heavy oils.',
    tip: 'Don’t pop closed whiteheads—slap on a hydrocolloid patch if it comes to a head so it heals flat without leaving a mark.',
  },
  blackheads: {
    label: 'Blackheads',
    extraMatter: 'Blackheads are oxidized oil plugs, NOT trapped dirt—scrubbing harder won’t wash them away, but oil-soluble salicylic acid dissolves them.',
    tip: 'Skip sticky nose pore strips that tear delicate skin; use a 2% BHA leave-on 2–3 nights a week on your nose/chin.',
  },
  inflamed_pimples: {
    label: 'Red / Swollen Pimples',
    extraMatter: 'Calming bacteria and swelling safely (2.5%–4% benzoyl peroxide wash + soothing moisturizer) beats drying spots out with toothpaste or rubbing alcohol.',
    tip: 'Ice wrapped in a clean cloth for 2 minutes can calm angry swelling before applying a gentle hydrocolloid patch.',
  },
  dark_marks: {
    label: 'Dark Marks After Breakouts',
    extraMatter: 'Post-pimple brown or pink spots are inflammation footprints—daily SPF 30+ plus gentle brighteners (azelaic acid or 4%–5% niacinamide) are what actually fade them.',
    tip: 'Stopping new pimples AND never picking are the fastest ways to stop new dark marks from forming.',
  },
  prevention: {
    label: 'Mostly Clear / Prevention',
    extraMatter: 'Keeping your routine simple (gentle cleanser + right-weight moisturizer + morning SPF) protects your barrier so you don’t trigger breakouts.',
    tip: 'Introduce only ONE new product every 2 weeks so if a bump pops up, you know right away what caused it.',
  },
};

const SKIN_TYPE_NOTES: Record<SkinType, string> = {
  dry: 'With dry skin, creamy/hydrating textures and fragrance-free barrier support matter most—keep strong acne acids to 1–2x/week.',
  oily: 'With oily skin, pick water-light gels and fluids that control shine without stripping—never skip lightweight moisturizer.',
  combo: 'With combo skin, treat zones differently: keep exfoliants on your shiny T-zone and cushion dry cheeks with moisturizer.',
  sensitive: 'With sensitive skin, fragrance-free and lower % actives win every time—always patch-test along your jawline for 2 nights.',
};

interface SampleQaEntry {
  keywords: string[];
  answerTitle: string;
  directAnswer: string;
  keyTakeaways: string[];
  watchOuts: string[];
}

const SAMPLE_QA_KB: SampleQaEntry[] = [
  {
    keywords: ['salicylic', 'bha', 'benzoyl', 'together', 'mix', 'layer'],
    answerTitle: 'Mixing Salicylic Acid (BHA) & Benzoyl Peroxide',
    directAnswer:
      'Skip layering them in the exact same step—both dry out skin fast when stacked together. Using a benzoyl peroxide wash in the morning and salicylic acid 2–3 nights a week (or alternating nights) gives you the acne-fighting boost without wrecking your skin barrier.',
    keyTakeaways: [
      'Wash-off benzoyl peroxide (2.5%–4%) in the AM is much gentler than 10% leave-on creams.',
      'Keep leave-on 2% BHA to 2–3 nights per week at first.',
      'Always follow with a plain, fragrance-free moisturizer.',
    ],
    watchOuts: [
      'If your cheeks feel tight, shiny, or sting when applying moisturizer, pause both actives for 3–4 days.',
      'Benzoyl peroxide bleaches dark towels and pillowcases—use white ones!',
    ],
  },
  {
    keywords: ['patch', 'pimple sticker', 'deep', 'blind', 'under skin', 'cyst', 'hydrocolloid'],
    answerTitle: 'Do Pimple Patches Work on Deep Under-Skin Bumps?',
    directAnswer:
      'Regular flat hydrocolloid patches do NOT pull pus out of deep under-the-skin blind pimples because there is no open surface pore yet. Still, sticking one on keeps you from squeezing or picking—which stops a deep bump from turning into a dark mark.',
    keyTakeaways: [
      'Regular hydrocolloid patches work best once a pimple has a visible white head.',
      'For deep throbbing bumps, a brief cool compress (wrapped ice) + plain soothing moisturizer helps calm swelling.',
      'If deep painful cysts happen often, check in with a doctor or dermatologist.',
    ],
    watchOuts: [
      'Never squeeze a deep under-skin bump—it pushes inflammation deeper and lengthens healing.',
    ],
  },
  {
    keywords: ['sting', 'burn', 'moisturizer', 'hurt', 'red', 'peel'],
    answerTitle: 'Why Moisturizer Stings on Stressed or Acne-Prone Skin',
    directAnswer:
      'When even a gentle moisturizer stings, it usually means your outer skin barrier is temporarily raw from over-exfoliating, harsh acne washes, or cold/dry air. Switch to a stripped-down recovery routine (gentle non-medicated cleanser + plain ceramide/panthenol moisturizer + SPF) for 5–7 days.',
    keyTakeaways: [
      'Pause salicylic acid, glycolic acid, retinoids, and benzoyl peroxide until stinging stops.',
      'Avoid scented lotions or cooling menthol products while skin feels raw.',
    ],
    watchOuts: [
      'Pushing through stinging with more acne treatments almost always triggers worse redness and flaking.',
    ],
  },
  {
    keywords: ['dark mark', 'spot', 'fade', 'scar', 'how long', 'hyperpigmentation'],
    answerTitle: 'How Long Do Post-Pimple Dark Marks Take to Fade?',
    directAnswer:
      'Flat pink or brown spots left after a pimple heals usually fade gradually over 6 to 12+ weeks—NOT overnight. Daily SPF 30+ every morning is the biggest game-changer because UV light tells skin to darken those marks back up.',
    keyTakeaways: [
      'Sunscreen every morning stops marks from getting darker.',
      'Gentle ingredients like 10% azelaic acid or 4%–5% niacinamide help speed up fading safely.',
      'Hands off active pimples: picking is the #1 cause of long-lasting dark spots.',
    ],
    watchOuts: [
      'Beware harsh DIY lemon juice, undiluted apple cider vinegar, or high-% peels—they burn skin and make marks darker.',
    ],
  },
];

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    @Inject(AppConfigService)
    private readonly config: AppConfigService,
    @Inject(McpClientService)
    private readonly mcpClient: McpClientService,
    @Inject(ApiLoggerService)
    private readonly apiLogger: ApiLoggerService,
  ) {}

  async consultCategory(dto: ConsultCategoryDto): Promise<CategoryConsultResult> {
    if (!this.config.shouldUseMockFallback) {
      return this.consultViaLiveMcp(dto);
    }
    return this.consultViaSampleAdapter(dto);
  }

  async askQuestion(dto: AskQuestionDto): Promise<AskQuestionResult> {
    if (!this.config.shouldUseMockFallback) {
      return this.askViaLiveMcp(dto);
    }
    return this.askViaSampleAdapter(dto);
  }

  async checkClaim(dto: CheckClaimDto): Promise<VerificationVerdict> {
    if (!this.config.shouldUseMockFallback) {
      return this.evaluateViaLiveMcp(dto);
    }
    return this.evaluateViaSampleAdapter(dto);
  }

  private detectPreviewTestState(text: string): 'rate_capped' | 'rate_limited' | null {
    const lower = text.toLowerCase();
    if (lower.includes('rate_capped') || lower.includes('ratecap-test')) return 'rate_capped';
    if (lower.includes('rate_limited') || lower.includes('ratelimit-test')) return 'rate_limited';
    return null;
  }

  private parseTruthPackLaws(
    rawText?: string,
    content?: unknown,
  ): {
    laws: string[];
    gates: string[];
    consultFocus?: string;
    isNotCovered: boolean;
  } {
    const obj =
      typeof content === 'object' && content !== null
        ? (content as Record<string, unknown>)
        : null;

    if (obj && String(obj.status || '').toLowerCase() === 'not_covered') {
      return { laws: [], gates: [], isNotCovered: true };
    }

    const extractItems = (arr: unknown): string[] => {
      if (!Array.isArray(arr)) return [];
      return arr
        .map((item) => {
          if (typeof item === 'string') return item.trim();
          if (item && typeof item === 'object') {
            const rec = item as Record<string, unknown>;
            if (typeof rec.text === 'string') return rec.text.trim();
            if (typeof rec.rule === 'string') return rec.rule.trim();
            if (typeof rec.summary === 'string') return rec.summary.trim();
          }
          return '';
        })
        .filter(Boolean);
    };

    const pack =
      obj?.pack && typeof obj.pack === 'object'
        ? (obj.pack as Record<string, unknown>)
        : obj;

    if (pack) {
      const jsonLaws = extractItems(pack.laws);
      const jsonGates = extractItems(pack.gates);
      if (jsonLaws.length > 0 || jsonGates.length > 0) {
        return {
          laws: jsonLaws,
          gates: jsonGates,
          isNotCovered: false,
        };
      }
    }

    const text =
      rawText ||
      (obj && typeof obj.summary === 'string' ? obj.summary : '') ||
      '';

    if (!text) {
      return { laws: [], gates: [], isNotCovered: false };
    }

    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const laws: string[] = [];
    const gates: string[] = [];
    let consultFocus: string | undefined;
    let section: 'none' | 'laws' | 'gates' = 'none';

    for (const line of lines) {
      if (line.startsWith('CONSULT_FOCUS:')) {
        consultFocus = line.replace(/^CONSULT_FOCUS:\s*/i, '').trim();
        continue;
      }
      if (/^LAWS:/i.test(line)) {
        section = 'laws';
        continue;
      }
      if (/^(ELIMINATION[_\s]?GATES|GATES):/i.test(line)) {
        section = 'gates';
        continue;
      }
      if (line.startsWith('- ')) {
        const cleaned = line
          .slice(2)
          .replace(/^\[[^\]]+\]\s*/, '')
          .trim();
        if (!cleaned) continue;
        if (section === 'gates') {
          gates.push(cleaned);
        } else {
          laws.push(cleaned);
        }
      }
    }

    return { laws, gates, consultFocus, isNotCovered: false };
  }

  private async consultViaLiveMcp(dto: ConsultCategoryDto): Promise<CategoryConsultResult> {
    const blemishInfo = BLEMISH_FOCUS[dto.blemishType];
    const baseGuide = CATEGORY_GUIDE[dto.category];
    const consultQuestion = (
      dto.question ||
      `${dto.skinType} skin, ${dto.blemishType.replace('_', ' ')}, facial ${dto.category.replace('_', ' ')} ingredients barrier pore safety`
    ).slice(0, 500);
    const groundContext = `${dto.skinType} skin, ${dto.blemishType.replace('_', ' ')}, ${dto.category.replace('_', ' ')}`.slice(
      0,
      500,
    );

    const consultRes = await this.mcpClient
      .callTool('fact_checking', ['axioms_consult'], {
        category: 'skincare-actives',
        question: consultQuestion,
      })
      .catch((err) => ({
        toolUsed: 'axioms_consult',
        content: { error: err instanceof Error ? err.message : 'unavailable' },
        honestIssue: undefined as 'rate_capped' | 'rate_limited' | 'merchant_not_found' | undefined,
        retryAfterSeconds: undefined as number | undefined,
        rawText: undefined as string | undefined,
      }));

    if (consultRes.honestIssue === 'rate_capped' || consultRes.honestIssue === 'rate_limited') {
      return {
        honestState: consultRes.honestIssue,
        retryAfterSeconds: consultRes.retryAfterSeconds,
        stateNotice:
          consultRes.honestIssue === 'rate_capped'
            ? 'Axioms Truth & Verification reached its current lookup cap (`rate_capped`). Showing core science guardrails cleanly without crashing.'
            : 'Axioms Truth & Verification is briefly rate-limited (`rate_limited`). Wait a moment before refreshing.',
        dataSource: 'live_mcp',
        skinProfile: { skinType: dto.skinType, blemishType: dto.blemishType, category: dto.category },
        headline: `${baseGuide.title} · ${consultRes.honestIssue}`,
        whatActuallyMatters: [SKIN_TYPE_NOTES[dto.skinType], blemishInfo.extraMatter, ...baseGuide.matters],
        lookForIngredients: baseGuide.lookFor,
        skipOrWatchOut: baseGuide.skip,
        poreClogRisk: baseGuide.poreRisk,
        teenRoutineTip: blemishInfo.tip,
        groundedFacts: [`Live MCP surfaced honest state: ${consultRes.honestIssue}`],
        checkedAt: new Date().toISOString(),
        mcpMeta: {
          endpoint: this.config.truthMcpUrl,
          scope: 'fact_checking',
          toolsUsed: [consultRes.toolUsed],
          isSamplePreview: false,
        },
      };
    }

    const groundRes = await this.mcpClient
      .callTool('fact_checking', ['axioms_ground'], {
        category: 'skincare-actives',
        context: groundContext,
      })
      .catch((err) => ({
        toolUsed: 'axioms_ground',
        content: { error: err instanceof Error ? err.message : 'unavailable' },
        honestIssue: undefined as 'rate_capped' | 'rate_limited' | 'merchant_not_found' | undefined,
        retryAfterSeconds: undefined as number | undefined,
        rawText: undefined as string | undefined,
      }));

    const honestIssue =
      groundRes.honestIssue === 'rate_capped' || groundRes.honestIssue === 'rate_limited'
        ? groundRes.honestIssue
        : 'ok';

    const consultPack = this.parseTruthPackLaws(consultRes.rawText, consultRes.content);
    const groundPack = this.parseTruthPackLaws(groundRes.rawText, groundRes.content);

    const combinedLaws = Array.from(new Set([...consultPack.laws, ...groundPack.laws])).slice(0, 4);
    const combinedGates = Array.from(new Set([...consultPack.gates, ...groundPack.gates])).slice(0, 3);

    return {
      honestState: honestIssue,
      retryAfterSeconds: groundRes.retryAfterSeconds,
      ...(honestIssue !== 'ok'
        ? {
            stateNotice:
              honestIssue === 'rate_capped'
                ? 'Axioms Truth & Verification reached its lookup cap (`rate_capped`).'
                : 'Axioms Truth & Verification is briefly rate-limited (`rate_limited`).',
          }
        : {}),
      dataSource: 'live_mcp',
      skinProfile: {
        skinType: dto.skinType,
        blemishType: dto.blemishType,
        category: dto.category,
      },
      headline: `${baseGuide.title} · ${dto.skinType.charAt(0).toUpperCase() + dto.skinType.slice(1)} + ${blemishInfo.label}`,
      whatActuallyMatters: [
        SKIN_TYPE_NOTES[dto.skinType],
        blemishInfo.extraMatter,
        ...(combinedLaws.length > 0 ? combinedLaws.slice(0, 2) : baseGuide.matters),
      ],
      lookForIngredients: baseGuide.lookFor,
      skipOrWatchOut: [
        ...baseGuide.skip,
        ...combinedGates.map((g, i) => ({
          label: `Axioms Rule ${i + 1}`,
          why: g,
        })),
      ].slice(0, 4),
      poreClogRisk: baseGuide.poreRisk,
      teenRoutineTip: blemishInfo.tip,
      groundedFacts:
        combinedLaws.length > 0
          ? combinedLaws
          : [`Grounded for ${dto.skinType} skin + ${blemishInfo.label} in ${dto.category}.`],
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.truthMcpUrl,
        scope: 'fact_checking',
        toolsUsed: [consultRes.toolUsed, groundRes.toolUsed],
        isSamplePreview: false,
      },
    };
  }

  private consultViaSampleAdapter(dto: ConsultCategoryDto): CategoryConsultResult {
    const baseGuide = CATEGORY_GUIDE[dto.category];
    const blemishInfo = BLEMISH_FOCUS[dto.blemishType];
    const skinNote = SKIN_TYPE_NOTES[dto.skinType];

    const response: CategoryConsultResult = {
      honestState: 'ok',
      dataSource: 'sample_preview',
      skinProfile: {
        skinType: dto.skinType,
        blemishType: dto.blemishType,
        category: dto.category,
      },
      headline: `${baseGuide.title} · ${dto.skinType.charAt(0).toUpperCase() + dto.skinType.slice(1)} + ${blemishInfo.label}`,
      whatActuallyMatters: [skinNote, blemishInfo.extraMatter, ...baseGuide.matters],
      lookForIngredients: baseGuide.lookFor,
      skipOrWatchOut: baseGuide.skip,
      poreClogRisk: baseGuide.poreRisk,
      teenRoutineTip: blemishInfo.tip,
      groundedFacts: [
        `Combo checked: ${dto.skinType} skin × ${blemishInfo.label} × ${dto.category}.`,
        'Ingredient selection and category criteria are grounded strictly on skincare science—store discounts never change product picks.',
      ],
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.truthMcpUrl,
        scope: 'fact_checking',
        toolsUsed: ['axioms_consult', 'axioms_ground'],
        isSamplePreview: true,
        notice: 'Sample preview mode active.',
      },
    };

    this.apiLogger.append({
      eventType: 'mcp_tool_read',
      toolName: 'axioms_consult + axioms_ground',
      scope: 'fact_checking',
      dataSource: 'sample_preview',
      summary: `Consulted ${dto.category} criteria for ${dto.skinType} + ${dto.blemishType}`,
      readData: {
        skinType: dto.skinType,
        blemishType: dto.blemishType,
        category: dto.category,
        lookForCount: response.lookForIngredients.length,
        mattersCount: response.whatActuallyMatters.length,
      },
    });

    return response;
  }

  private askViaSampleAdapter(dto: AskQuestionDto): AskQuestionResult {
    const testState = this.detectPreviewTestState(dto.question);
    if (testState) {
      const result: AskQuestionResult = {
        honestState: testState,
        retryAfterSeconds: testState === 'rate_limited' ? 15 : undefined,
        stateNotice:
          testState === 'rate_capped'
            ? 'Honest state: `rate_capped` — your lookup cap was reached, so we paused cleanly without crashing.'
            : 'Honest state: `rate_limited` — too many fast requests; wait ~15 seconds and ask again.',
        dataSource: 'sample_preview',
        question: dto.question.trim(),
        skinProfile: { skinType: dto.skinType, blemishType: dto.blemishType, category: dto.category },
        answerTitle: testState === 'rate_capped' ? 'Lookup Cap Reached (rate_capped)' : 'Slow Down a Sec (rate_limited)',
        directAnswer: 'Nothing broke! We surfaced the exact throttle state honestly instead of making up skincare advice.',
        keyTakeaways: [],
        watchOuts: [],
        confidenceLabel: 'Service Throttled',
        checkedAt: new Date().toISOString(),
        mcpMeta: {
          endpoint: this.config.truthMcpUrl,
          scope: 'fact_checking',
          toolsUsed: ['axioms_consult', 'axioms_ground'],
          isSamplePreview: true,
        },
      };
      this.apiLogger.append({
        eventType: 'mcp_tool_read',
        toolName: 'axioms_consult + axioms_ground',
        scope: 'fact_checking',
        dataSource: 'sample_preview',
        summary: `Ask Question surfaced honest state: ${testState}`,
        readData: { question: dto.question, honestState: testState },
      });
      return result;
    }

    const q = dto.question.toLowerCase();
    let best: SampleQaEntry | null = null;
    let bestScore = 0;

    for (const entry of SAMPLE_QA_KB) {
      let score = 0;
      for (const kw of entry.keywords) {
        if (q.includes(kw)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        best = entry;
      }
    }

    const blemishInfo = BLEMISH_FOCUS[dto.blemishType];
    const catGuide = CATEGORY_GUIDE[dto.category];

    const result: AskQuestionResult = best && bestScore >= 1
      ? {
          honestState: 'ok',
          dataSource: 'sample_preview',
          question: dto.question.trim(),
          skinProfile: { skinType: dto.skinType, blemishType: dto.blemishType, category: dto.category },
          answerTitle: best.answerTitle,
          directAnswer: best.directAnswer,
          keyTakeaways: [...best.keyTakeaways, SKIN_TYPE_NOTES[dto.skinType]],
          watchOuts: best.watchOuts,
          confidenceLabel: 'Grounded Science',
          checkedAt: new Date().toISOString(),
          mcpMeta: {
            endpoint: this.config.truthMcpUrl,
            scope: 'fact_checking',
            toolsUsed: ['axioms_consult', 'axioms_ground'],
            isSamplePreview: true,
          },
        }
      : {
          honestState: 'not_covered',
          stateNotice:
            'This exact question isn’t in the offline sample Q&A pack yet—here is what applies to your active skin combo, and live Axioms MCP answers open-ended questions directly.',
          dataSource: 'sample_preview',
          question: dto.question.trim(),
          skinProfile: { skinType: dto.skinType, blemishType: dto.blemishType, category: dto.category },
          answerTitle: `Grounded Guidance for ${dto.skinType} skin + ${blemishInfo.label}`,
          directAnswer: `${SKIN_TYPE_NOTES[dto.skinType]} ${blemishInfo.extraMatter}`,
          keyTakeaways: [catGuide.matters[0], blemishInfo.tip],
          watchOuts: catGuide.skip.map((s) => `${s.label}: ${s.why}`),
          confidenceLabel: 'Needs More Context',
          checkedAt: new Date().toISOString(),
          mcpMeta: {
            endpoint: this.config.truthMcpUrl,
            scope: 'fact_checking',
            toolsUsed: ['axioms_consult', 'axioms_ground'],
            isSamplePreview: true,
          },
        };

    this.apiLogger.append({
      eventType: 'mcp_tool_read',
      toolName: 'axioms_consult + axioms_ground',
      scope: 'fact_checking',
      dataSource: 'sample_preview',
      summary: `Answered skincare question (${result.honestState}): "${dto.question.slice(0, 60)}"`,
      readData: {
        question: dto.question,
        honestState: result.honestState,
        skinType: dto.skinType,
        blemishType: dto.blemishType,
        category: dto.category,
      },
    });

    return result;
  }

  private async askViaLiveMcp(dto: AskQuestionDto): Promise<AskQuestionResult> {
    const cleanQuestion = dto.question.trim().slice(0, 500);
    const contextText = `${dto.skinType} skin, ${dto.blemishType.replace('_', ' ')}, ${dto.category.replace('_', ' ')}: ${cleanQuestion}`.slice(
      0,
      500,
    );

    const consultRes = await this.mcpClient
      .callTool('fact_checking', ['axioms_consult'], {
        category: 'skincare-actives',
        question: cleanQuestion,
      })
      .catch((err) => ({
        toolUsed: 'axioms_consult',
        content: { error: err instanceof Error ? err.message : 'unavailable' },
        honestIssue: undefined as 'rate_capped' | 'rate_limited' | 'merchant_not_found' | undefined,
        retryAfterSeconds: undefined as number | undefined,
        rawText: undefined as string | undefined,
      }));

    if (consultRes.honestIssue === 'rate_capped' || consultRes.honestIssue === 'rate_limited') {
      return {
        honestState: consultRes.honestIssue,
        retryAfterSeconds: consultRes.retryAfterSeconds,
        stateNotice:
          consultRes.honestIssue === 'rate_capped'
            ? 'Truth & Verification hit its lookup cap (`rate_capped`). Try again later without losing your profile.'
            : 'Too many quick requests (`rate_limited`). Give it a few seconds and ask again.',
        dataSource: 'live_mcp',
        question: dto.question.trim(),
        skinProfile: { skinType: dto.skinType, blemishType: dto.blemishType, category: dto.category },
        answerTitle:
          consultRes.honestIssue === 'rate_capped'
            ? 'Daily Lookup Cap Reached'
            : 'Briefly Rate Limited',
        directAnswer:
          'We received a throttle signal from Axioms.ai instead of guessing an answer. Your selected skin combo is saved.',
        keyTakeaways: [],
        watchOuts: [],
        confidenceLabel: 'Service Throttled',
        checkedAt: new Date().toISOString(),
        mcpMeta: {
          endpoint: this.config.truthMcpUrl,
          scope: 'fact_checking',
          toolsUsed: [consultRes.toolUsed],
          isSamplePreview: false,
        },
      };
    }

    const groundRes = await this.mcpClient
      .callTool('fact_checking', ['axioms_ground'], {
        category: 'skincare-actives',
        context: contextText,
      })
      .catch((err) => ({
        toolUsed: 'axioms_ground',
        content: { error: err instanceof Error ? err.message : 'unavailable' },
        honestIssue: undefined as 'rate_capped' | 'rate_limited' | 'merchant_not_found' | undefined,
        retryAfterSeconds: undefined as number | undefined,
        rawText: undefined as string | undefined,
      }));

    const honestIssue =
      groundRes.honestIssue === 'rate_capped' || groundRes.honestIssue === 'rate_limited'
        ? groundRes.honestIssue
        : 'ok';

    const consultPack = this.parseTruthPackLaws(consultRes.rawText, consultRes.content);
    const groundPack = this.parseTruthPackLaws(groundRes.rawText, groundRes.content);
    const allLaws = Array.from(new Set([...consultPack.laws, ...groundPack.laws]));
    const allGates = Array.from(new Set([...consultPack.gates, ...groundPack.gates]));

    // Also match teen-friendly sample Q&A context when applicable so answers read clearly for 13+ users
    const qLower = cleanQuestion.toLowerCase();
    let bestQa: SampleQaEntry | null = null;
    let bestQaScore = 0;
    for (const entry of SAMPLE_QA_KB) {
      let score = 0;
      for (const kw of entry.keywords) {
        if (qLower.includes(kw)) score += 1;
      }
      if (score > bestQaScore) {
        bestQaScore = score;
        bestQa = entry;
      }
    }

    const directAnswer =
      bestQa && bestQaScore >= 1
        ? bestQa.directAnswer
        : allLaws[0] ||
          `${SKIN_TYPE_NOTES[dto.skinType]} ${BLEMISH_FOCUS[dto.blemishType].extraMatter}`;

    const keyTakeaways = Array.from(
      new Set([
        ...(bestQa && bestQaScore >= 1 ? bestQa.keyTakeaways.slice(0, 2) : []),
        ...allLaws.slice(0, 3),
        SKIN_TYPE_NOTES[dto.skinType],
      ]),
    ).slice(0, 4);

    return {
      honestState: honestIssue,
      retryAfterSeconds: groundRes.retryAfterSeconds,
      dataSource: 'live_mcp',
      question: dto.question.trim(),
      skinProfile: { skinType: dto.skinType, blemishType: dto.blemishType, category: dto.category },
      answerTitle:
        bestQa && bestQaScore >= 1
          ? bestQa.answerTitle
          : `Grounded Answer (${dto.skinType} · ${BLEMISH_FOCUS[dto.blemishType].label})`,
      directAnswer,
      keyTakeaways,
      watchOuts: [
        ...(bestQa && bestQaScore >= 1 ? bestQa.watchOuts : []),
        ...allGates.slice(0, 2),
      ],
      confidenceLabel:
        honestIssue !== 'ok'
          ? 'Service Throttled'
          : allLaws.length > 0
            ? 'Grounded Science'
            : 'Needs More Context',
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.truthMcpUrl,
        scope: 'fact_checking',
        toolsUsed: [consultRes.toolUsed, groundRes.toolUsed],
        isSamplePreview: false,
      },
    };
  }

  private async evaluateViaLiveMcp(dto: CheckClaimDto): Promise<VerificationVerdict> {
    const blemishType: BlemishType = dto.blemishType || 'whiteheads';
    const category: ProductCategory = dto.category || 'moisturizer';
    const primaryGoal: PrimaryGoal = dto.primaryGoal || 'barrier';
    const fullProduct = dto.brand ? `${dto.brand} ${dto.productName}` : dto.productName;

    const groundedClaim = [
      `For facial skincare (${dto.skinType} skin, ${blemishType}):`,
      `${fullProduct} (${category}) claims "${dto.claim}".`,
      dto.ingredientsContext ? `Key ingredients: ${dto.ingredientsContext}.` : '',
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 5900);

    const consultQuestion = `${fullProduct} ${dto.claim} ${dto.ingredientsContext || ''} ${dto.skinType} skin ${blemishType}`.slice(
      0,
      500,
    );

    const [consultResult, checkResult] = await Promise.all([
      this.mcpClient
        .callTool('fact_checking', ['axioms_consult'], {
          category: 'skincare-actives',
          question: consultQuestion,
        })
        .catch((err) => ({
          toolUsed: 'axioms_consult',
          content: { error: err instanceof Error ? err.message : 'unavailable' },
          honestIssue: undefined as 'rate_capped' | 'rate_limited' | 'merchant_not_found' | undefined,
          retryAfterSeconds: undefined as number | undefined,
          rawText: undefined as string | undefined,
        })),
      this.mcpClient
        .callTool('fact_checking', ['axioms_check'], {
          claim: groundedClaim,
          category: 'skincare-actives',
        })
        .catch((err) => ({
          toolUsed: 'axioms_check',
          content: { error: err instanceof Error ? err.message : 'unavailable' },
          honestIssue: undefined as 'rate_capped' | 'rate_limited' | 'merchant_not_found' | undefined,
          retryAfterSeconds: undefined as number | undefined,
          rawText: undefined as string | undefined,
        })),
    ]);

    const firstThrottle =
      checkResult.honestIssue === 'rate_capped' || checkResult.honestIssue === 'rate_limited'
        ? checkResult.honestIssue
        : consultResult.honestIssue === 'rate_capped' || consultResult.honestIssue === 'rate_limited'
          ? consultResult.honestIssue
          : undefined;

    if (firstThrottle) {
      return {
        honestState: firstThrottle,
        retryAfterSeconds: checkResult.retryAfterSeconds ?? consultResult.retryAfterSeconds,
        stateNotice:
          firstThrottle === 'rate_capped'
            ? 'Truth & Verification hit its lookup cap (`rate_capped`). Try again later.'
            : 'Truth & Verification is briefly throttled (`rate_limited`). Try again in a moment.',
        dataSource: 'live_mcp',
        verificationStatus: firstThrottle,
        statusLabel:
          firstThrottle === 'rate_capped'
            ? 'Lookup Cap Reached (rate_capped)'
            : 'Rate Limited — Try Again Soon (rate_limited)',
        summary:
          'We surfaced the upstream throttle cleanly instead of crashing or guessing whether this product claim is true.',
        productName: dto.productName.trim(),
        brand: dto.brand?.trim() || '',
        claim: dto.claim.trim(),
        skinProfile: { skinType: dto.skinType, blemishType, category, primaryGoal },
        scopeConditions: [],
        caveatsAndDisqualifiers: [],
        skinProfileFitNotes: [],
        activePairingGuidance: null,
        evidenceSources: [],
        checkedAt: new Date().toISOString(),
        mcpMeta: {
          endpoint: this.config.truthMcpUrl,
          scope: 'fact_checking',
          toolUsed: checkResult.toolUsed,
          toolsUsed: [checkResult.toolUsed, consultResult.toolUsed],
          isSamplePreview: false,
        },
      };
    }

    const payload = (typeof checkResult.content === 'object' && checkResult.content !== null
      ? checkResult.content
      : {}) as Record<string, unknown>;

    const rawStatus = String(payload.status || payload.verdict || '').toLowerCase();
    const verificationStatus: VerificationStatus =
      rawStatus === 'verified' || rawStatus === 'graded' && String(payload.verdict || '').toLowerCase() === 'verified'
        ? 'verified'
        : rawStatus === 'checked_not_settled' || rawStatus.includes('cond') || rawStatus.includes('mixed')
          ? 'conditional'
          : rawStatus === 'failed_check' || rawStatus.includes('refut') || rawStatus.includes('unsup')
            ? 'unsupported'
            : rawStatus === 'pending'
              ? 'pending'
              : rawStatus === 'budget_deferred'
                ? 'rate_capped'
                : 'not_covered';

    const consultPack = this.parseTruthPackLaws(consultResult.rawText, consultResult.content);
    const dynamicNotes = this.buildProfileFitNotes(
      dto.skinType,
      blemishType,
      category,
      dto.claim,
      dto.ingredientsContext,
    );
    const profileNotes = Array.from(
      new Set([
        SKIN_TYPE_NOTES[dto.skinType],
        BLEMISH_FOCUS[blemishType].extraMatter,
        ...dynamicNotes,
      ]),
    );

    const honestState: TruthHonestState =
      verificationStatus === 'pending'
        ? 'pending'
        : verificationStatus === 'not_covered'
          ? 'not_covered'
          : verificationStatus === 'rate_capped'
            ? 'rate_capped'
            : 'ok';

    const plainTruth = typeof payload.plain_truth === 'string' ? payload.plain_truth : '';
    const conditionText = typeof payload.condition === 'string' ? payload.condition : '';
    const whatWouldChange = typeof payload.what_would_change === 'string' ? payload.what_would_change : '';
    const reasonText = typeof payload.reason === 'string' ? payload.reason : '';

    const summary =
      plainTruth ||
      (verificationStatus === 'pending'
        ? `Live claim verification is queued (${payload.check_id ? String(payload.check_id) : 'pending'}). Showing grounded Axioms skincare active rules for "${dto.claim}" below instead of guessing.`
        : consultPack.laws[0] ||
          'Axioms.ai checked this skincare claim against its skincare-actives Truth Pack.');

    return {
      honestState,
      ...(verificationStatus === 'pending'
        ? {
            stateNotice:
              'Honest state: Axioms claim grading queued an async check (`pending`). Showing grounded skincare active laws below rather than guessing.',
          }
        : verificationStatus === 'not_covered'
          ? {
              stateNotice: reasonText
                ? `Axioms status: ${reasonText}`
                : 'Claim status is not yet covered in the live claim index; showing matching Truth Pack rules.',
            }
          : {}),
      dataSource: 'live_mcp',
      verificationStatus,
      statusLabel: this.defaultLabelForStatus(verificationStatus),
      summary,
      productName: dto.productName.trim(),
      brand: dto.brand?.trim() || '',
      claim: dto.claim.trim(),
      skinProfile: {
        skinType: dto.skinType,
        blemishType,
        category,
        primaryGoal,
      },
      scopeConditions: [
        ...(conditionText ? [conditionText] : []),
        ...consultPack.laws.slice(0, 3),
      ],
      caveatsAndDisqualifiers: [
        ...(whatWouldChange ? [whatWouldChange] : []),
        ...consultPack.gates.slice(0, 2),
        ...this.detectIngredientRedFlags(dto.skinType, dto.ingredientsContext),
      ],
      skinProfileFitNotes: profileNotes,
      activePairingGuidance:
        consultPack.gates[0] ||
        'Do not stack multiple strong exfoliants or benzoyl peroxide on the same night.',
      evidenceSources: consultPack.laws.length > 0 ? [{ title: 'Axioms.ai skincare-actives Truth Pack', authority: 'Axioms.ai' }] : [],
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.truthMcpUrl,
        scope: 'fact_checking',
        toolUsed: checkResult.toolUsed,
        toolsUsed: [checkResult.toolUsed, consultResult.toolUsed],
        isSamplePreview: false,
      },
    };
  }

  private evaluateViaSampleAdapter(dto: CheckClaimDto): VerificationVerdict {
    const blemishType: BlemishType = dto.blemishType || 'whiteheads';
    const category: ProductCategory = dto.category || 'moisturizer';
    const primaryGoal: PrimaryGoal = dto.primaryGoal || 'barrier';
    const haystack = `${dto.brand || ''} ${dto.productName} ${dto.claim} ${dto.ingredientsContext || ''}`.toLowerCase();

    const testState = this.detectPreviewTestState(haystack);
    if (testState) {
      const verdict: VerificationVerdict = {
        honestState: testState,
        retryAfterSeconds: testState === 'rate_limited' ? 15 : undefined,
        stateNotice:
          testState === 'rate_capped'
            ? 'Honest state: `rate_capped` — daily verification quota hit. Handled smoothly without crashing.'
            : 'Honest state: `rate_limited` — request burst limit reached. Wait ~15s and retry.',
        dataSource: 'sample_preview',
        verificationStatus: testState,
        statusLabel:
          testState === 'rate_capped'
            ? 'Lookup Cap Reached (rate_capped)'
            : 'Rate Limited — Try Again Soon (rate_limited)',
        summary: 'Nothing crashed! We report throttle limits honestly instead of faking a skincare verdict.',
        productName: dto.productName.trim(),
        brand: dto.brand?.trim() || '',
        claim: dto.claim.trim(),
        skinProfile: { skinType: dto.skinType, blemishType, category, primaryGoal },
        scopeConditions: [],
        caveatsAndDisqualifiers: [],
        skinProfileFitNotes: [],
        activePairingGuidance: null,
        evidenceSources: [],
        checkedAt: new Date().toISOString(),
        mcpMeta: {
          endpoint: this.config.truthMcpUrl,
          scope: 'fact_checking',
          toolUsed: 'axioms_ground',
          toolsUsed: ['axioms_ground', 'axioms_consult'],
          isSamplePreview: true,
        },
      };

      this.apiLogger.append({
        eventType: 'mcp_tool_read',
        toolName: 'axioms_ground + axioms_consult',
        scope: 'fact_checking',
        dataSource: 'sample_preview',
        summary: `Product check surfaced honest state: ${testState}`,
        readData: { productName: dto.productName, honestState: testState },
      });

      return verdict;
    }

    let bestMatch: SampleClaimRecord | null = null;
    let bestScore = 0;

    for (const record of SAMPLE_CLAIMS_KB) {
      let score = 0;
      for (const kw of record.matchProductKeywords) {
        if (haystack.includes(kw)) score += 3;
      }
      for (const kw of record.matchClaimKeywords) {
        if (haystack.includes(kw)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestMatch = record;
      }
    }

    if (!bestMatch || bestScore < 3) {
      const hasAbsoluteHyperbole = /(overnight|100% pore|miracle|botox in|permanent erase)/i.test(haystack);
      bestMatch = hasAbsoluteHyperbole
        ? SAMPLE_CLAIMS_KB.find((r) => r.status === 'unsupported') || null
        : null;
    }

    if (!bestMatch) {
      const profileNotes = this.buildProfileFitNotes(
        dto.skinType,
        blemishType,
        category,
        dto.claim,
        dto.ingredientsContext,
      );
      const verdict: VerificationVerdict = {
        honestState: 'not_covered',
        stateNotice: 'Not in the local sample registry yet—surfaced honestly instead of guessing.',
        dataSource: 'sample_preview',
        verificationStatus: 'not_covered',
        statusLabel: 'Not Covered Yet — Connect Live Axioms MCP',
        summary: `We don’t have "${dto.brand ? `${dto.brand} ` : ''}${dto.productName}" saved in the local sample preview yet. Instead of guessing, we show this gap honestly.`,
        productName: dto.productName.trim(),
        brand: dto.brand?.trim() || '',
        claim: dto.claim.trim(),
        skinProfile: {
          skinType: dto.skinType,
          blemishType,
          category,
          primaryGoal,
        },
        scopeConditions: [
          'Connect AXIOMS_API_KEY or OAuth on the server to query live Axioms.ai Truth & Verification (https://mcp.axioms.ai/mcp).',
        ],
        caveatsAndDisqualifiers: [
          'Not being in the sample preview does not mean a product is bad—it just needs live verification lookup.',
          ...this.detectIngredientRedFlags(dto.skinType, dto.ingredientsContext),
        ],
        skinProfileFitNotes: profileNotes,
        activePairingGuidance:
          'Check the back label for added fragrance, drying alcohol, or doubled-up acids before putting it on your face.',
        evidenceSources: [],
        checkedAt: new Date().toISOString(),
        mcpMeta: {
          endpoint: this.config.truthMcpUrl,
          scope: 'fact_checking',
          toolUsed: 'axioms_ground',
          toolsUsed: ['axioms_ground', 'axioms_consult'],
          isSamplePreview: true,
          notice: 'Sample preview mode active.',
        },
      };

      this.apiLogger.append({
        eventType: 'mcp_tool_read',
        toolName: 'axioms_ground + axioms_consult',
        scope: 'fact_checking',
        dataSource: 'sample_preview',
        summary: `Evaluated "${dto.productName}" (${verdict.verificationStatus})`,
        readData: {
          productName: verdict.productName,
          claim: verdict.claim,
          skinType: dto.skinType,
          blemishType,
          category,
          verificationStatus: verdict.verificationStatus,
        },
      });

      return verdict;
    }

    const extraWarnings = this.detectIngredientRedFlags(dto.skinType, dto.ingredientsContext);
    const skinTypeNote = bestMatch.fitBySkinType[dto.skinType];
    const blemishNote = bestMatch.fitByBlemishType[blemishType];
    const fitNotes = Array.from(
      new Set(
        [
          skinTypeNote,
          blemishNote,
          ...this.buildProfileFitNotes(
            dto.skinType,
            blemishType,
            category,
            dto.claim,
            dto.ingredientsContext,
          ),
        ].filter((v): v is string => Boolean(v)),
      ),
    );

    const verdict: VerificationVerdict = {
      honestState: bestMatch.status === 'pending' ? 'pending' : 'ok',
      dataSource: 'sample_preview',
      verificationStatus: bestMatch.status,
      statusLabel: bestMatch.statusLabel,
      summary: bestMatch.summary,
      productName: dto.productName.trim(),
      brand: dto.brand?.trim() || bestMatch.brand,
      claim: dto.claim.trim(),
      skinProfile: {
        skinType: dto.skinType,
        blemishType,
        category,
        primaryGoal,
      },
      scopeConditions: bestMatch.scopeConditions,
      caveatsAndDisqualifiers: [...bestMatch.caveatsAndDisqualifiers, ...extraWarnings],
      skinProfileFitNotes: fitNotes,
      activePairingGuidance: bestMatch.activePairingGuidance,
      evidenceSources: bestMatch.evidenceSources,
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.truthMcpUrl,
        scope: 'fact_checking',
        toolUsed: 'axioms_ground',
        toolsUsed: ['axioms_ground', 'axioms_consult'],
        isSamplePreview: true,
        notice: 'Sample preview mode active.',
      },
    };

    this.apiLogger.append({
      eventType: 'mcp_tool_read',
      toolName: 'axioms_ground + axioms_consult',
      scope: 'fact_checking',
      dataSource: 'sample_preview',
      summary: `Evaluated "${verdict.productName}" -> ${verdict.verificationStatus}`,
      readData: {
        productName: verdict.productName,
        brand: verdict.brand,
        claim: verdict.claim,
        skinType: dto.skinType,
        blemishType,
        category,
        verificationStatus: verdict.verificationStatus,
        fitNotesCount: verdict.skinProfileFitNotes.length,
      },
    });

    return verdict;
  }

  private detectIngredientRedFlags(skinType: SkinType, ingredientsContext?: string): string[] {
    if (!ingredientsContext?.trim()) return [];
    const text = ingredientsContext.toLowerCase();
    const warnings: string[] = [];

    if ((skinType === 'sensitive' || skinType === 'dry') && /(fragrance|parfum|linalool|limonene|essential oil)/i.test(text)) {
      warnings.push('Added fragrance or essential oils can make dry or sensitive skin sting and turn red.');
    }
    if ((skinType === 'sensitive' || skinType === 'dry') && /(alcohol denat|sd alcohol)/i.test(text)) {
      warnings.push('Denatured alcohol near the top of the label can dry out your barrier fast.');
    }
    if (/(glycolic|salicylic|retinol|tretinoin|adapalene)/i.test(text) && /(benzoyl peroxide|ascorbic)/i.test(text)) {
      warnings.push('Strong actives together—use one in the morning or alternate nights so you don’t peel.');
    }
    return warnings;
  }

  private buildProfileFitNotes(
    skinType: SkinType,
    blemishType: BlemishType,
    category: ProductCategory,
    claim: string,
    ingredientsContext?: string,
  ): string[] {
    const notes: string[] = [];
    const lowerClaim = claim.toLowerCase();

    if (skinType === 'sensitive' && /(exfoli|acid|peel|retinol|scrub)/i.test(lowerClaim)) {
      notes.push('Sensitive skin note: start 1–2 nights a week and stop if your cheeks feel hot or tight.');
    }
    if (skinType === 'oily' && /(rich|balm|heavy|butter|oil)/i.test(lowerClaim)) {
      notes.push('Oily skin note: rich textures work best only on dry flakes, not all over shiny areas.');
    }
    if (blemishType === 'dark_marks' && !/(spf|sunscreen)/i.test(lowerClaim)) {
      notes.push('Dark marks note: daily SPF 30+ every morning is required so sun doesn’t darken old pimple spots.');
    }
    if (blemishType === 'inflamed_pimples' && /(scrub|grain|walnut)/i.test(lowerClaim)) {
      notes.push('Swollen pimple warning: gritty scrubs tear inflamed spots and make red marks last longer.');
    }
    if (ingredientsContext?.trim() && notes.length === 0) {
      notes.push(`Checked for ${skinType} skin · ${BLEMISH_FOCUS[blemishType].label} in ${category}.`);
    }

    return notes;
  }

  private defaultLabelForStatus(status: VerificationStatus): string {
    switch (status) {
      case 'verified':
        return 'Verified Claim';
      case 'conditional':
        return 'Works With Limits';
      case 'unsupported':
        return 'Not Backed / Overhyped';
      case 'pending':
        return 'Pending Verification';
      case 'rate_capped':
        return 'Lookup Cap Reached (rate_capped)';
      case 'rate_limited':
        return 'Rate Limited (rate_limited)';
      default:
        return 'Not Covered';
    }
  }
}

@Controller('api/verification')
export class VerificationController {
  constructor(
    @Inject(VerificationService)
    private readonly verificationService: VerificationService,
  ) {}

  @Post('consult')
  async consultCategory(
    @Body(
      new ValidationPipe({
        expectedType: ConsultCategoryDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: ConsultCategoryDto,
  ): Promise<CategoryConsultResult> {
    return this.verificationService.consultCategory(dto);
  }

  @Post('ask')
  async askQuestion(
    @Body(
      new ValidationPipe({
        expectedType: AskQuestionDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: AskQuestionDto,
  ): Promise<AskQuestionResult> {
    return this.verificationService.askQuestion(dto);
  }

  @Post('check')
  async checkClaim(
    @Body(
      new ValidationPipe({
        expectedType: CheckClaimDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: CheckClaimDto,
  ): Promise<VerificationVerdict> {
    return this.verificationService.checkClaim(dto);
  }
}

@Module({
  imports: [McpClientModule],
  controllers: [VerificationController],
  providers: [VerificationService],
})
export class VerificationModule {}
