/**
 * Platform-wide constants shared between client and server code.
 * Enum values MUST match the Prisma enums 1:1 (see prisma/schema.prisma).
 */

export const APP_NAME = "DzVid";

export const NICHES = [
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
] as const;
export type NicheKey = (typeof NICHES)[number];

export const CONTENT_TYPES = [
  "TALKING_HEAD",
  "UNBOXING",
  "VOICEOVER",
  "TUTORIAL",
  "TESTIMONIAL",
  "SKIT",
] as const;
export type ContentTypeKey = (typeof CONTENT_TYPES)[number];

export const CREATOR_LANGUAGES = [
  "DARIJA",
  "ARABIC",
  "FRENCH",
  "KABYLE",
  "ENGLISH",
] as const;
export type CreatorLanguageKey = (typeof CREATOR_LANGUAGES)[number];

export const DURATIONS = [15, 30, 60] as const;
export const ASPECT_RATIOS = [
  "VERTICAL_9_16",
  "SQUARE_1_1",
  "HORIZONTAL_16_9",
] as const;
export type AspectRatioKey = (typeof ASPECT_RATIOS)[number];

/** Algerian mobile numbers: 05/06/07 + 8 digits, optional +213 international format. */
export const ALGERIAN_PHONE_REGEX =
  /^(?:(\+213|00213)([567]\d{8})|(0[567]\d{8}))$/;

/** CCP account: digits (10) + 2-digit key. */
export const CCP_NUMBER_REGEX = /^\d{1,10}$/;
export const CCP_KEY_REGEX = /^\d{2}$/;

/** BaridiMob RIP: 20 digits. */
export const RIP_REGEX = /^\d{20}$/;
