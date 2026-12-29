import { auth } from "@/lib/auth";
import { PaymentsQueue } from "@/features/payments/payments-queue";

export default async function PaymentsPage() {
  const session = await auth();
  return <PaymentsQueue roles={session?.user?.roles ?? []} />;
}
