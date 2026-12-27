"use client";

import { useTranslations } from "next-intl";
import { FolderKanban } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { AddPortfolioItem } from "@/components/uploads/add-portfolio-item";

export interface PortfolioMedia {
  id: string;
  title: string | null;
  videoUrl: string;
  thumbnailUrl: string | null;
}

export function PortfolioClient({ items }: { items: PortfolioMedia[] }) {
  const t = useTranslations("portfolio");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>

      <AddPortfolioItem />

      {items.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={t("empty")}
          description={t("emptyHint")}
          className="pt-6"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="bg-card overflow-hidden rounded-2xl border shadow-sm">
              <video
                controls
                preload="metadata"
                src={item.videoUrl}
                poster={item.thumbnailUrl ?? undefined}
                className="bg-muted aspect-[9/16] w-full object-contain"
              />
              <div className="p-3">
                <p className="truncate text-sm font-semibold">
                  {item.title ?? t("untitled")}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
