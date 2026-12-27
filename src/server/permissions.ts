import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import type { Role } from "@prisma/client";
import type { Session } from "next-auth";

export type AppSession = Session;

/** Returns the current session or null (never throws). */
export async function getSession(): Promise<AppSession | null> {
  return auth();
}

/**
 * Require a signed-in user (optionally with one of `roles`).
 * Redirects to /{locale}/login?next=… when unauthenticated and to the role
 * home when the role does not match.
 */
export async function requireUser(roles?: Role[]): Promise<AppSession> {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user?.id) {
    const from = roles?.[0]?.toLowerCase() ?? "app";
    redirect(`/${locale}/login?next=${encodeURIComponent(from)}`);
  }
  if (roles && roles.length > 0 && !roles.includes(session.user.role)) {
    const home =
      session.user.role === "ADMIN"
        ? "admin"
        : session.user.role === "BRAND"
          ? "brand"
          : "creator";
    redirect(`/${locale}/${home}`);
  }
  return session;
}

/** Creator profile of the signed-in user, or redirect to creator onboarding. */
export async function requireCreatorProfile() {
  const session = await requireUser(["CREATOR"]);
  const profile = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!profile) redirect("/creator/onboarding");
  return { session, creator: profile };
}

/** Brand profile of the signed-in user, or redirect to brand onboarding. */
export async function requireBrandProfile() {
  const session = await requireUser(["BRAND"]);
  const profile = await db.brandProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!profile) redirect("/brand/onboarding");
  return { session, brand: profile };
}

export async function requireAdmin() {
  const session = await requireUser(["ADMIN"]);
  return session;
}

/** True when the user owns the order (as brand or as creator). */
export function isOrderParticipant(
  order: {
    brandProfile: { userId: string };
    creatorProfile: { userId: string };
  },
  userId: string,
): boolean {
  return (
    order.brandProfile.userId === userId ||
    order.creatorProfile.userId === userId
  );
}

/** True when the user is part of the program (owner brand or joined creator). */
export function isProgramParticipant(
  program: {
    brandProfile: { userId: string };
    members: { creatorProfileId: string }[];
    membersCreatorUserIds?: string[];
  },
  creatorProfile: { id: string } | null,
  userId: string,
): boolean {
  if (program.brandProfile.userId === userId) return true;
  if (!creatorProfile) return false;
  return program.members.some((m) => m.creatorProfileId === creatorProfile.id);
}
