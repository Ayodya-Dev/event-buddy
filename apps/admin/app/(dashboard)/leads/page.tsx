import { Suspense } from "react";
import { auth } from "@/lib/auth";
import { LeadsTable } from "@/features/leads/leads-table";

export default async function LeadsPage() {
  const session = await auth();
  return (
    <Suspense fallback={null}>
      <LeadsTable roles={session?.user?.roles ?? []} />
    </Suspense>
  );
}
