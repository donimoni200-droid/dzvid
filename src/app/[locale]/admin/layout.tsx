import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { auth } from "@/server/auth";
import { RoleShell } from "@/components/layout/role-shell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user?.id) redirect(`/${locale}/login?next=admin`);
  if (session.user.role !== "ADMIN") {
    redirect(`/${locale}/${session.user.role === "BRAND" ? "brand" : "creator"}`);
  }
  return <RoleShell role="admin">{children}</RoleShell>;
}
