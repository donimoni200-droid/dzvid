import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { auth } from "@/server/auth";
import { RoleShell } from "@/components/layout/role-shell";

export default async function BrandLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user?.id) redirect(`/${locale}/login?next=brand`);
  if (session.user.role !== "BRAND") {
    redirect(`/${locale}/${session.user.role === "ADMIN" ? "admin" : "creator"}`);
  }
  return <RoleShell role="brand">{children}</RoleShell>;
}
