import { OrderDetail } from "@/components/orders/order-detail";

export default async function CreatorOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrderDetail orderId={id} viewerRole="creator" />;
}
