import { z } from "zod";

import {
  ALGERIAN_PHONE_REGEX,
  CCP_KEY_REGEX,
  CCP_NUMBER_REGEX,
  RIP_REGEX,
} from "@/lib/constants";

/**
 * All form/API validation schemas in one place. Validation error messages are
 * TRANSLATION KEYS under the "form" namespace (e.g. "form.errors.email") —
 * the client resolves them with next-intl. Never hardcode user-facing text.
 */

const E = {
  required: "form.errors.required",
  email: "form.errors.email",
  emailTaken: "form.errors.emailTaken",
  password: "form.errors.password",
  code: "form.errors.code",
  minLength: "form.errors.minLength",
  number: "form.errors.number",
  positive: "form.errors.positive",
  max: "form.errors.max",
  url: "form.errors.url",
  phone: "form.errors.phone",
  ccp: "form.errors.ccp",
  rip: "form.errors.rip",
  wilaya: "form.errors.wilaya",
  passwordMatch: "form.errors.passwordMatch",
} as const;

export const emailField = z
  .string()
  .trim()
  .min(1, E.required)
  .email(E.email)
  .toLowerCase();

export const passwordField = z
  .string()
  .min(8, E.password)
  .regex(/[A-Za-z]/, E.password)
  .regex(/[0-9]/, E.password);

export const optionalUrl = z
  .string()
  .trim()
  .url(E.url)
  .max(300, E.max)
  .optional()
  .or(z.literal("").transform(() => undefined));

// ─── Auth ────────────────────────────────────────────────────────────────────

export const registerSchema = z.object({
  email: emailField,
  password: passwordField,
  role: z.enum(["CREATOR", "BRAND"]),
});

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, E.required),
});

export const verifyEmailSchema = z.object({
  email: emailField,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, E.code),
});

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, E.required),
    password: passwordField,
  })
  .required();

// ─── Creator onboarding / profile ───────────────────────────────────────────

export const creatorOnboardingSchema = z.object({
  displayName: z.string().trim().min(2, E.minLength).max(60, E.max),
  bio: z.string().trim().max(600, E.max).optional().or(z.literal("")),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
  birthYear: z.coerce
    .number()
    .int(E.number)
    .min(1950, E.number)
    .max(2010, E.number)
    .optional(),
  wilayaId: z.coerce.number().int(E.number).min(1, E.wilaya).max(58, E.wilaya),
  languages: z
    .array(z.enum(["DARIJA", "ARABIC", "FRENCH", "KABYLE", "ENGLISH"]))
    .min(1, E.required),
  niches: z
    .array(
      z.enum([
        "BEAUTY",
        "FASHION",
        "HOME",
        "TECH",
        "FOOD",
        "HEALTH",
        "KIDS",
        "SPORT",
        "CARS",
        "EDUCATION",
        "APPS",
        "OTHER",
      ]),
    )
    .min(1, E.required),
  contentTypes: z
    .array(
      z.enum([
        "TALKING_HEAD",
        "UNBOXING",
        "VOICEOVER",
        "TUTORIAL",
        "TESTIMONIAL",
        "SKIT",
      ]),
    ),
  basePrice: z.coerce.number().int(E.number).min(500, E.positive),
  instagramUrl: optionalUrl,
  tiktokUrl: optionalUrl,
  phone: z.string().trim().regex(ALGERIAN_PHONE_REGEX, E.phone),
});

export const portfolioItemSchema = z.object({
  title: z.string().trim().max(120, E.max).optional().or(z.literal("")),
});

// ─── Brand onboarding ────────────────────────────────────────────────────────

export const brandOnboardingSchema = z.object({
  companyName: z.string().trim().min(2, E.minLength).max(80, E.max),
  website: optionalUrl,
  facebookUrl: optionalUrl,
  instagramUrl: optionalUrl,
  wilayaId: z.coerce.number().int(E.number).min(1, E.wilaya).max(58, E.wilaya),
  industry: z
    .enum([
      "BEAUTY",
      "FASHION",
      "HOME",
      "TECH",
      "FOOD",
      "HEALTH",
      "KIDS",
      "SPORT",
      "CARS",
      "EDUCATION",
      "APPS",
      "OTHER",
    ])
    .optional(),
  description: z.string().trim().max(800, E.max).optional().or(z.literal("")),
});

// ─── Briefs, applications, invitations, direct hire ──────────────────────────

export const briefSchema = z.object({
  title: z.string().trim().min(4, E.minLength).max(120, E.max),
  productName: z.string().trim().min(2, E.minLength).max(120, E.max),
  productDescription: z.string().trim().min(20, E.minLength).max(2000, E.max),
  productUrl: optionalUrl,
  deliverables: z.string().trim().min(20, E.minLength).max(2000, E.max),
  videoCount: z.coerce.number().int(E.number).min(1).max(10),
  durationSeconds: z.coerce.number().int(E.number).refine(
    (v) => [15, 30, 60].includes(v),
    E.number,
  ),
  aspectRatio: z.enum(["VERTICAL_9_16", "SQUARE_1_1", "HORIZONTAL_16_9"]),
  languages: z
    .array(z.enum(["DARIJA", "ARABIC", "FRENCH", "KABYLE", "ENGLISH"]))
    .min(1, E.required),
  niches: z
    .array(
      z.enum([
        "BEAUTY",
        "FASHION",
        "HOME",
        "TECH",
        "FOOD",
        "HEALTH",
        "KIDS",
        "SPORT",
        "CARS",
        "EDUCATION",
        "APPS",
        "OTHER",
      ]),
    ),
  creatorGender: z.enum(["ANY", "MALE", "FEMALE"]),
  wilayaIds: z.array(z.coerce.number().int(E.number).min(1).max(58)),
  budgetPerVideo: z.coerce.number().int(E.number).min(3000, E.positive),
  shipsProduct: z.boolean(),
  referenceLinks: z.array(optionalUrl),
  deadlineDays: z.coerce.number().int(E.number).min(3).max(30),
  maxCreators: z.coerce.number().int(E.number).min(1).max(20),
});

export const applicationSchema = z.object({
  briefId: z.string().min(1, E.required),
  message: z.string().trim().min(20, E.minLength).max(1500, E.max),
  proposedPrice: z.coerce.number().int(E.number).min(500, E.positive),
});

export const invitationSchema = z.object({
  briefId: z.string().min(1, E.required),
  creatorProfileId: z.string().min(1, E.required),
  message: z.string().trim().min(10, E.minLength).max(1500, E.max),
});

export const directHireSchema = z.object({
  creatorProfileId: z.string().min(1, E.required),
  title: z.string().trim().min(4, E.minLength).max(120, E.max),
  requirements: z.string().trim().min(20, E.minLength).max(2000, E.max),
  videoCount: z.coerce.number().int(E.number).min(1).max(10),
  pricePerVideo: z.coerce.number().int(E.number).min(3000, E.positive),
  deadlineDays: z.coerce.number().int(E.number).min(3).max(30),
  shipsProduct: z.boolean().default(false),
});

// ─── Orders ──────────────────────────────────────────────────────────────────

export const submissionNoteSchema = z.object({
  note: z.string().trim().max(1000, E.max).optional().or(z.literal("")),
});

export const revisionSchema = z.object({
  feedback: z.string().trim().min(10, E.minLength).max(1500, E.max),
});

export const shipSchema = z.object({
  shippingCompany: z.string().trim().min(2, E.minLength).max(60, E.max),
  trackingNumber: z.string().trim().min(4, E.minLength).max(60, E.max),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int(E.number).min(1, E.number).max(5, E.number),
  comment: z.string().trim().max(800, E.max).optional().or(z.literal("")),
});

export const disputeSchema = z.object({
  orderId: z.string().min(1, E.required),
  reason: z.string().trim().min(20, E.minLength).max(2000, E.max),
});

export const cancelSchema = z.object({
  reason: z.string().trim().min(10, E.minLength).max(1000, E.max),
});

// ─── Wallet ──────────────────────────────────────────────────────────────────

export const payoutMethodSchema = z
  .object({
    type: z.enum(["CCP", "BARIDIMOB_RIP"]),
    fullName: z.string().trim().min(3, E.minLength).max(80, E.max),
    ccpNumber: z.string().trim().optional().or(z.literal("")),
    ccpKey: z.string().trim().optional().or(z.literal("")),
    rip: z.string().trim().optional().or(z.literal("")),
    isDefault: z.boolean().default(false),
  })
  .superRefine((val, ctx) => {
    if (val.type === "CCP") {
      if (!CCP_NUMBER_REGEX.test(val.ccpNumber ?? "")) {
        ctx.addIssue({ code: "custom", path: ["ccpNumber"], message: E.ccp });
      }
      if (!CCP_KEY_REGEX.test(val.ccpKey ?? "")) {
        ctx.addIssue({ code: "custom", path: ["ccpKey"], message: E.ccp });
      }
    } else if (!RIP_REGEX.test(val.rip ?? "")) {
      ctx.addIssue({ code: "custom", path: ["rip"], message: E.rip });
    }
  });

export const payoutRequestSchema = z.object({
  amount: z.coerce.number().int(E.number).min(500, E.positive),
  payoutMethodId: z.string().min(1, E.required),
});

// ─── Programs (Trybe-style) ──────────────────────────────────────────────────

export const programProductSchema = z.object({
  name: z.string().trim().min(2, E.minLength).max(120, E.max),
  price: z.coerce.number().int(E.number).min(100, E.positive),
  description: z.string().trim().max(500, E.max).optional().or(z.literal("")),
});

export const programSchema = z.object({
  title: z.string().trim().min(4, E.minLength).max(120, E.max),
  description: z.string().trim().min(20, E.minLength).max(2000, E.max),
  guidelines: z.string().trim().min(20, E.minLength).max(3000, E.max),
  niche: z
    .enum([
      "BEAUTY",
      "FASHION",
      "HOME",
      "TECH",
      "FOOD",
      "HEALTH",
      "KIDS",
      "SPORT",
      "CARS",
      "EDUCATION",
      "APPS",
      "OTHER",
    ])
    .optional(),
  commissionType: z.enum(["FLAT_PER_SALE", "PERCENT_OF_PRODUCT"]),
  commissionValue: z.coerce.number().int(E.number).min(1, E.positive),
  offersSamples: z.boolean().default(false),
  products: z.array(programProductSchema).min(1, E.required).max(20),
});

export const programTopupSchema = z.object({
  programId: z.string().min(1, E.required),
  amount: z.coerce.number().int(E.number).min(2000, E.positive),
});

export const confirmSaleSchema = z.object({
  programId: z.string().min(1, E.required),
  promoCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{4,10}$/, E.code),
  productId: z.string().optional(),
  quantity: z.coerce.number().int(E.number).min(1).max(100),
  saleAmount: z.coerce.number().int(E.number).min(0),
  note: z.string().trim().max(300, E.max).optional().or(z.literal("")),
});

export const programVideoFeedbackSchema = z.object({
  videoId: z.string().min(1, E.required),
  approve: z.boolean(),
  feedback: z.string().trim().max(1000, E.max).optional().or(z.literal("")),
});

export const sampleRequestSchema = z.object({
  programId: z.string().min(1, E.required),
  productId: z.string().optional(),
  fullName: z.string().trim().min(3, E.minLength).max(80, E.max),
  phone: z.string().trim().regex(ALGERIAN_PHONE_REGEX, E.phone),
  wilayaId: z.coerce.number().int(E.number).min(1, E.wilaya).max(58, E.wilaya),
  addressNote: z.string().trim().min(10, E.minLength).max(300, E.max),
});

export const sampleStatusSchema = z.object({
  sampleId: z.string().min(1, E.required),
  status: z.enum(["SHIPPED", "DELIVERED", "DECLINED"]),
  trackingNumber: z.string().trim().max(60, E.max).optional().or(z.literal("")),
});

// ─── Chat ─────────────────────────────────────────────────────────────────────

export const chatMessageSchema = z.object({
  conversationId: z.string().min(1, E.required),
  body: z.string().trim().max(2000, E.max),
});

// ─── Admin ────────────────────────────────────────────────────────────────────

export const adminSettingsSchema = z.object({
  brandFeePercent: z.coerce.number().int(E.number).min(0).max(20),
  creatorCommissionPercent: z.coerce.number().int(E.number).min(0).max(40),
  programCommissionPercent: z.coerce.number().int(E.number).min(0).max(30),
  minPayout: z.coerce.number().int(E.number).min(500),
  autoApproveDays: z.coerce.number().int(E.number).min(1).max(30),
  minBudgetPerVideo: z.coerce.number().int(E.number).min(1000),
});

export const adminVerifySchema = z.object({
  profileId: z.string().min(1, E.required),
  decision: z.enum(["VERIFIED", "REJECTED"]),
  reason: z.string().trim().max(500, E.max).optional().or(z.literal("")),
});

export const adminPayoutSchema = z.object({
  payoutId: z.string().min(1, E.required),
  action: z.enum(["PAID", "REJECTED"]),
  paymentReference: z.string().trim().min(2, E.minLength).max(80, E.max),
  adminNote: z.string().trim().max(500, E.max).optional().or(z.literal("")),
});

export const adminDisputeSchema = z.object({
  disputeId: z.string().min(1, E.required),
  resolution: z.enum(["RESOLVED_CREATOR", "RESOLVED_BRAND", "RESOLVED_SPLIT"]),
  creatorShare: z.coerce.number().int(E.number).min(0).optional(),
  resolutionNote: z.string().trim().min(10, E.minLength).max(1000, E.max),
});

export const adminUserSchema = z.object({
  userId: z.string().min(1, E.required),
  action: z.enum(["SUSPEND", "ACTIVATE"]),
});

export const adminProgramRefundSchema = z.object({
  programId: z.string().min(1, E.required),
  amount: z.coerce.number().int(E.number).min(1, E.positive),
  reference: z.string().trim().min(2, E.minLength).max(80, E.max),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreatorOnboardingInput = z.infer<typeof creatorOnboardingSchema>;
export type BrandOnboardingInput = z.infer<typeof brandOnboardingSchema>;
export type BriefInput = z.infer<typeof briefSchema>;
export type ApplicationInput = z.infer<typeof applicationSchema>;
export type DirectHireInput = z.infer<typeof directHireSchema>;
export type ProgramInput = z.infer<typeof programSchema>;
export type PayoutMethodInput = z.infer<typeof payoutMethodSchema>;
export type SampleRequestInput = z.infer<typeof sampleRequestSchema>;
