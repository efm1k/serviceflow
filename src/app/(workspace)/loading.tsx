import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div className="grid gap-3">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-40" />
      <Skeleton className="h-64" />
    </div>
  );
}
