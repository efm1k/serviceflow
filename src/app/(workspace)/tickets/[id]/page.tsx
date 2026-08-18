import { TicketPage } from "@/components/ticket-page";

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TicketPage id={id} />;
}
