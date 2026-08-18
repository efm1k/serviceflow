import { notFound } from "next/navigation";
import { isDemoModeEnabled } from "@/lib/auth/demo";
import { DemoLogin } from "@/components/demo-login";

export default function DemoPage() {
  if (!isDemoModeEnabled()) notFound();
  return <DemoLogin />;
}
