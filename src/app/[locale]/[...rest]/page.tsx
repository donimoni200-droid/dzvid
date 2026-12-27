import { notFound } from "next/navigation";

/**
 * Catch-all for unknown routes inside a valid locale.
 * Renders the translated 404 page (see ../not-found.tsx).
 */
export default function CatchAllPage() {
  notFound();
}
