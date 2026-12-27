import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FolderKanban } from "lucide-react";

import { db } from "@/server/db";
import { requireCreatorProfile } from "@/server/permissions";
import { getMediaUrl } from "@/server/storage";
import { PortfolioClient } from "@/components/creators/portfolio-client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("portfolio");
  return { title: t("title") };
}

export default async function PortfolioPage() {
  const { creator } = await requireCreatorProfile();
  const t = await getTranslations("portfolio");
  void t;

  const items = await db.portfolioItem.findMany({
    where: { creatorProfileId: creator.id },
    orderBy: { order: "asc" },
  });
  const media = await Promise.all(
    items.map(async (item) => ({
      id: item.id,
      title: item.title,
      videoUrl: await getMediaUrl(item.videoKey),
      thumbnailUrl: item.thumbnailKey ? await getMediaUrl(item.thumbnailKey) : null,
    })),
  );

  return <PortfolioClient items={media} />;
}
