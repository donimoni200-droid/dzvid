import { Logo } from "@/components/shared/logo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="from-accent/40 via-background to-background flex min-h-dvh flex-col items-center justify-center gap-8 bg-gradient-to-b px-4 py-10">
      <Logo />
      <div className="bg-card w-full max-w-md rounded-2xl border p-6 shadow-sm sm:p-8">
        {children}
      </div>
    </div>
  );
}
