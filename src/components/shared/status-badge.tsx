import type { OrderStatus, PaymentStatus, PayoutStatus, ProgramStatus, ProgramVideoStatus, SampleRequestStatus, ApplicationStatus, InvitationStatus, VerificationStatus } from "@prisma/client";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

/**
 * Colored status badges — labels live in each locale file under "statuses".
 * One shared color map keeps every list/detail page consistent.
 */

type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "accent";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  info: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  success:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  warning:
    "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  danger: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  accent: "bg-cta/15 text-cta",
};

const ORDER_TONES: Record<OrderStatus, Tone> = {
  PENDING_PAYMENT: "warning",
  FUNDED: "info",
  AWAITING_SHIPMENT: "info",
  IN_PROGRESS: "info",
  SUBMITTED: "accent",
  REVISION_REQUESTED: "warning",
  APPROVED: "success",
  COMPLETED: "success",
  CANCELLED: "danger",
  DISPUTED: "danger",
};

const PAYMENT_TONES: Record<PaymentStatus, Tone> = {
  PENDING: "warning",
  PAID: "success",
  FAILED: "danger",
  CANCELED: "danger",
  EXPIRED: "neutral",
};

const PAYOUT_TONES: Record<PayoutStatus, Tone> = {
  REQUESTED: "warning",
  PROCESSING: "info",
  PAID: "success",
  REJECTED: "danger",
};

const PROGRAM_TONES: Record<ProgramStatus, Tone> = {
  DRAFT: "neutral",
  OPEN: "success",
  PAUSED: "warning",
  CLOSED: "neutral",
};

const OTHER_TONES: Record<string, Tone> = {
  PENDING: "warning",
  PENDING_REVIEW: "warning",
  APPROVED: "success",
  ACCEPTED: "success",
  VERIFIED: "success",
  REJECTED: "danger",
  DECLINED: "danger",
  WITHDRAWN: "neutral",
  SHIPPED: "info",
  DELIVERED: "success",
  REQUESTED: "warning",
  OPEN: "success",
  RESOLVED_CREATOR: "success",
  RESOLVED_BRAND: "danger",
  RESOLVED_SPLIT: "warning",
};

function statusTone(status: string): Tone {
  if (status in ORDER_TONES) return ORDER_TONES[status as OrderStatus];
  if (status in PAYMENT_TONES) return PAYMENT_TONES[status as PaymentStatus];
  if (status in PAYOUT_TONES) return PAYOUT_TONES[status as PayoutStatus];
  if (status in PROGRAM_TONES) return PROGRAM_TONES[status as ProgramStatus];
  return OTHER_TONES[status] ?? "neutral";
}

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label: string;
}) {
  return (
    <Badge
      variant="secondary"
      className={cn("border-transparent font-semibold", TONE_CLASSES[statusTone(status)])}
    >
      {label}
    </Badge>
  );
}
