import { auth } from "@/lib/auth";
import { RegistrationsTable } from "@/features/registrations/registrations-table";

export default async function RegistrationsPage() {
  const session = await auth();
  return <RegistrationsTable roles={session?.user?.roles ?? []} />;
}
