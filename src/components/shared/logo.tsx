import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/constants";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn("flex items-center gap-2", className)}
      aria-label={APP_NAME}
    >
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary shadow-sm">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="size-4"
          aria-hidden="true"
        >
          <path
            d="M8 5.8v12.4c0 .8.9 1.3 1.6.9l10-6.2c.6-.4.6-1.4 0-1.8l-10-6.2c-.7-.4-1.6.1-1.6.9Z"
            fill="currentColor"
            className="text-primary-foreground"
          />
          <path
            d="M3.5 6.5v11"
            stroke="currentColor"
            className="text-primary-foreground"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="text-xl font-extrabold tracking-tight text-foreground">
        {APP_NAME}
      </span>
    </Link>
  );
}
