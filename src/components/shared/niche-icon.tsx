import {
  Baby,
  CarFront,
  Cpu,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  Home,
  Shapes,
  Shirt,
  Smartphone,
  Sparkles,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

import type { NicheKey } from "@/lib/constants";

export const NICHE_ICONS: Record<NicheKey, LucideIcon> = {
  BEAUTY: Sparkles,
  FASHION: Shirt,
  HOME: Home,
  TECH: Cpu,
  FOOD: UtensilsCrossed,
  HEALTH: HeartPulse,
  KIDS: Baby,
  SPORT: Dumbbell,
  CARS: CarFront,
  EDUCATION: GraduationCap,
  APPS: Smartphone,
  OTHER: Shapes,
};

export function NicheIcon({
  niche,
  className,
}: {
  niche: NicheKey;
  className?: string;
}) {
  const Icon = NICHE_ICON_MAP.get(niche) ?? Shapes;
  return <Icon className={className} aria-hidden />;
}

const NICHE_ICON_MAP: Map<NicheKey, LucideIcon> = new Map(
  Object.entries(NICHE_ICONS) as [NicheKey, LucideIcon][],
);
