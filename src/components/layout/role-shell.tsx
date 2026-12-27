"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Briefcase,
  Clapperboard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
  Video,
  Wallet,
  X,
  FileSpreadsheet,
  Gavel,
  ScrollText,
  PiggyBank,
  FolderKanban,
} from "lucide-react";

import { Link, useRouter } from "@/i18n/navigation";
import { logoutAction } from "@/server/actions/auth";
import { Logo } from "@/components/shared/logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationBell } from "@/components/shared/notification-bell";
import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function creatorNav(t: ReturnType<typeof useTranslations>): NavItem[] {
  return [
    { href: "/creator/dashboard", label: t("dashboard"), icon: LayoutDashboard },
    { href: "/creator/briefs", label: t("findWork"), icon: Briefcase },
    { href: "/creator/orders", label: t("myOrders"), icon: Clapperboard },
    { href: "/creator/programs", label: t("programs"), icon: Video },
    { href: "/creator/applications", label: t("applications"), icon: FolderKanban },
    { href: "/creator/wallet", label: t("wallet"), icon: Wallet },
    { href: "/creator/portfolio", label: t("portfolio"), icon: ShieldCheck },
    { href: "/messages", label: t("messages"), icon: MessageSquare },
    { href: "/creator/settings", label: t("settings"), icon: Settings },
  ];
}

export function brandNav(t: ReturnType<typeof useTranslations>): NavItem[] {
  return [
    { href: "/brand/dashboard", label: t("dashboard"), icon: LayoutDashboard },
    { href: "/brand/briefs", label: t("briefs"), icon: Briefcase },
    { href: "/brand/programs", label: t("programs"), icon: Video },
    { href: "/brand/orders", label: t("orders"), icon: Clapperboard },
    { href: "/brand/creators", label: t("creators"), icon: Users },
    { href: "/messages", label: t("messages"), icon: MessageSquare },
    { href: "/brand/settings", label: t("settings"), icon: Settings },
  ];
}

export function adminNav(t: ReturnType<typeof useTranslations>): NavItem[] {
  return [
    { href: "/admin", label: t("overview"), icon: LayoutDashboard },
    { href: "/admin/users", label: t("users"), icon: Users },
    { href: "/admin/orders", label: t("orders"), icon: Clapperboard },
    { href: "/admin/briefs", label: t("briefs"), icon: Briefcase },
    { href: "/admin/programs", label: t("programs"), icon: Video },
    { href: "/admin/payouts", label: t("payouts"), icon: PiggyBank },
    { href: "/admin/disputes", label: t("disputes"), icon: Gavel },
    { href: "/admin/ledger", label: t("ledger"), icon: FileSpreadsheet },
    { href: "/admin/settings", label: t("settings"), icon: Settings },
    { href: "/admin/audit", label: t("auditLog"), icon: ScrollText },
  ];
}

/**
 * App shell for signed-in areas (creator / brand / admin): responsive sidebar
 * + top bar with language switcher, theme toggle, notifications and logout.
 */
export function RoleShell({
  role,
  children,
}: {
  role: "creator" | "brand" | "admin";
  children: React.ReactNode;
}) {
  const t = useTranslations("nav");
  const tNav = useTranslations(
    role === "admin" ? "adminNav" : role === "brand" ? "brandNav" : "creatorNav",
  );
  const items =
    role === "admin" ? adminNav(tNav) : role === "brand" ? brandNav(tNav) : creatorNav(tNav);
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === href ||
    (href !== `/${role === "admin" ? "admin" : role}` && pathname.startsWith(`${href}/`)) ||
    (href === "/messages" && pathname.startsWith("/messages"));

  const sidebar = (
    <nav className="flex flex-col gap-1" aria-label="Sections">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setOpen(false)}
          className={cn(
            "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
            isActive(item.href)
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-accent/60 hover:text-accent-foreground",
          )}
        >
          <item.icon className="size-4.5 shrink-0" />
          {item.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Top bar */}
      <header className="bg-background/85 supports-[backdrop-filter]:bg-background/70 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2">
            <button
              className="hover:bg-accent rounded-lg p-2 lg:hidden"
              onClick={() => setOpen(true)}
              aria-label={t("openMenu")}
            >
              <Menu className="size-5" />
            </button>
            <Logo />
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              href="/"
              className="text-muted-foreground hover:text-foreground hidden px-2 text-sm font-medium sm:block"
            >
              {t("backToSite")}
            </Link>
            <NotificationBell href="/notifications" />
            <ThemeToggle />
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
            <button
              className="text-muted-foreground hover:bg-accent hover:text-foreground flex items-center gap-2 rounded-lg p-2 text-sm font-medium"
              onClick={async () => {
                await logoutAction();
                router.push("/");
              }}
            >
              <LogOut className="size-4.5" />
              <span className="hidden md:inline">{t("logout")}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6">
        {/* Desktop sidebar */}
        <aside className="bg-card hidden w-60 shrink-0 self-start rounded-2xl border p-3 lg:sticky lg:top-[5.5rem] lg:block">
          {sidebar}
        </aside>

        {/* Mobile drawer */}
        {open ? (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog">
            <div
              className="absolute inset-0 bg-black/40"
              onClick={() => setOpen(false)}
            />
            <div className="bg-background absolute inset-y-0 start-0 w-72 border-e p-4 pt-6">
              <div className="mb-4 flex items-center justify-between">
                <Logo />
                <button
                  className="hover:bg-accent rounded-lg p-2"
                  onClick={() => setOpen(false)}
                  aria-label={t("closeMenu")}
                >
                  <X className="size-5" />
                </button>
              </div>
              <div className="mb-4 sm:hidden">
                <LanguageSwitcher />
              </div>
              {sidebar}
            </div>
          </div>
        ) : null}

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
