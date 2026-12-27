"use server";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { brandOnboardingSchema, creatorOnboardingSchema } from "@/lib/schemas";
import { fail, success, zodError, type ActionResult } from "./helpers";

/**
 * One-time onboarding wizards. A User is useless until the matching profile
 * exists; every role area redirects to /{role}/onboarding until it does.
 */

/** One-time onboarding + later updates from /creator/settings (upsert). */
export async function completeCreatorOnboardingAction(
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");

  const parsed = creatorOnboardingSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const data = parsed.data;

  const existing = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (existing) {
    // Settings screen reuses this action — update in place.
    await db.creatorProfile.update({
      where: { id: existing.id },
      data: {
        displayName: data.displayName,
        bio: data.bio || null,
        gender: data.gender ?? null,
        birthYear: data.birthYear ?? null,
        wilayaId: data.wilayaId,
        languages: data.languages,
        niches: data.niches,
        contentTypes: data.contentTypes,
        basePrice: data.basePrice,
        instagramUrl: data.instagramUrl ?? null,
        tiktokUrl: data.tiktokUrl ?? null,
      },
    });
    await db.user.update({
      where: { id: session.user.id },
      data: { phone: data.phone },
    });
    return success();
  }

  await db.creatorProfile.create({
    data: {
      userId: session.user.id,
      displayName: data.displayName,
      bio: data.bio || null,
      gender: data.gender ?? null,
      birthYear: data.birthYear ?? null,
      wilayaId: data.wilayaId,
      languages: data.languages,
      niches: data.niches,
      contentTypes: data.contentTypes,
      basePrice: data.basePrice,
      instagramUrl: data.instagramUrl ?? null,
      tiktokUrl: data.tiktokUrl ?? null,
      verificationStatus: "PENDING",
    },
  });
  await db.user.update({
    where: { id: session.user.id },
    data: { phone: data.phone },
  });
  return success();
}

export async function completeBrandOnboardingAction(
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");

  const parsed = brandOnboardingSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const data = parsed.data;

  const existing = await db.brandProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (existing) {
    await db.brandProfile.update({
      where: { id: existing.id },
      data: {
        companyName: data.companyName,
        website: data.website ?? null,
        facebookUrl: data.facebookUrl ?? null,
        instagramUrl: data.instagramUrl ?? null,
        wilayaId: data.wilayaId,
        industry: data.industry ?? null,
        description: data.description || null,
      },
    });
    return success();
  }

  await db.brandProfile.create({
    data: {
      userId: session.user.id,
      companyName: data.companyName,
      website: data.website ?? null,
      facebookUrl: data.facebookUrl ?? null,
      instagramUrl: data.instagramUrl ?? null,
      wilayaId: data.wilayaId,
      industry: data.industry ?? null,
      description: data.description || null,
      verificationStatus: "PENDING",
    },
  });
  return success();
}

/** Update the creator profile from /creator/settings. */
export async function updateCreatorProfileAction(
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CREATOR") {
    return fail("form.errors.forbidden");
  }
  const parsed = creatorOnboardingSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const data = parsed.data;

  const profile = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!profile) return fail("form.errors.notFound");

  await db.$transaction([
    db.creatorProfile.update({
      where: { id: profile.id },
      data: {
        displayName: data.displayName,
        bio: data.bio || null,
        gender: data.gender ?? null,
        birthYear: data.birthYear ?? null,
        wilayaId: data.wilayaId,
        languages: data.languages,
        niches: data.niches,
        contentTypes: data.contentTypes,
        basePrice: data.basePrice,
        instagramUrl: data.instagramUrl ?? null,
        tiktokUrl: data.tiktokUrl ?? null,
      },
    }),
    db.user.update({
      where: { id: session.user.id },
      data: { phone: data.phone },
    }),
  ]);
  return success();
}

/** Update the brand profile from /brand/settings. */
export async function updateBrandProfileAction(
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "BRAND") {
    return fail("form.errors.forbidden");
  }
  const parsed = brandOnboardingSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const data = parsed.data;

  const profile = await db.brandProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!profile) return fail("form.errors.notFound");

  await db.brandProfile.update({
    where: { id: profile.id },
    data: {
      companyName: data.companyName,
      website: data.website ?? null,
      facebookUrl: data.facebookUrl ?? null,
      instagramUrl: data.instagramUrl ?? null,
      wilayaId: data.wilayaId,
      industry: data.industry ?? null,
      description: data.description || null,
    },
  });
  return success();
}
