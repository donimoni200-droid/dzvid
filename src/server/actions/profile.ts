"use server";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { deleteObject, objectExists } from "@/server/storage";
import { portfolioItemSchema } from "@/lib/schemas";
import { fail, success, zodError, type ActionResult } from "./helpers";

/**
 * Portfolio management: creators add uploaded videos (the upload ticket comes
 * from requestPortfolioUploadAction) and can reorder or delete items.
 */

export async function addPortfolioItemAction(params: {
  key: string;
  title?: string;
}): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CREATOR") {
    return fail("form.errors.forbidden");
  }
  const parsed = portfolioItemSchema.safeParse({ title: params.title ?? "" });
  if (!parsed.success) return fail(zodError(parsed.error));

  const profile = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!profile) return fail("form.errors.forbidden");
  if (!params.key.startsWith(`portfolio/${profile.id}/`)) {
    return fail("form.errors.forbidden");
  }
  if (!(await objectExists(params.key))) return fail("uploads.errors.notUploaded");

  const count = await db.portfolioItem.count({ where: { creatorProfileId: profile.id } });
  if (count >= 12) return fail("portfolio.errors.tooMany");

  await db.portfolioItem.create({
    data: {
      creatorProfileId: profile.id,
      videoKey: params.key,
      title: params.title || null,
      order: count,
    },
  });
  return success();
}

export async function deletePortfolioItemAction(itemId: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CREATOR") {
    return fail("form.errors.forbidden");
  }
  const profile = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!profile) return fail("form.errors.forbidden");

  const item = await db.portfolioItem.findUnique({
    where: { id: itemId },
  });
  if (!item || item.creatorProfileId !== profile.id) return fail("form.errors.notFound");

  await db.portfolioItem.delete({ where: { id: item.id } });
  await deleteObject(item.videoKey).catch(() => undefined);
  return success();
}

export async function setAvatarAction(key: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CREATOR") {
    return fail("form.errors.forbidden");
  }
  const profile = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, avatarKey: true },
  });
  if (!profile) return fail("form.errors.forbidden");
  if (!key.startsWith(`avatars/${profile.id}/`)) return fail("form.errors.forbidden");
  if (!(await objectExists(key))) return fail("uploads.errors.notUploaded");

  if (profile.avatarKey) {
    await deleteObject(profile.avatarKey).catch(() => undefined);
  }
  await db.creatorProfile.update({
    where: { id: profile.id },
    data: { avatarKey: key },
  });
  return success();
}

export async function setLogoAction(key: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "BRAND") {
    return fail("form.errors.forbidden");
  }
  const profile = await db.brandProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, logoKey: true },
  });
  if (!profile) return fail("form.errors.forbidden");
  if (!key.startsWith(`logos/${profile.id}/`)) return fail("form.errors.forbidden");
  if (!(await objectExists(key))) return fail("uploads.errors.notUploaded");

  if (profile.logoKey) {
    await deleteObject(profile.logoKey).catch(() => undefined);
  }
  await db.brandProfile.update({
    where: { id: profile.id },
    data: { logoKey: key },
  });
  return success();
}
