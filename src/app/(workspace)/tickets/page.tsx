import { Suspense } from "react";
import { TicketsBoard } from "@/components/tickets-board";
import { Skeleton } from "@/components/ui";

export default function TicketsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <TicketsBoard />
    </Suspense>
  );
}
