import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { auth } from "@/server/auth";
import { RoleShell } from "@/components/layout/role-shell";

/**
 * Creator area. Role is verified here; pages additionally call
 * requireCreatorProfile() which redirects to /creator/onboarding until the
 * profile exists.
 */
export default async function CreatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user?.id) redirect(`/${locale}/login?next=creator`);
  if (session.user.role !== "CREATOR") {
    redirect(`/${locale}/${session.user.role === "ADMIN" ? "admin" : "brand"}`);
  }
  return <RoleShell role="creator">{children}</RoleShell>;
}
