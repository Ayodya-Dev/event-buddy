import { auth } from "@/lib/auth";
import { RegistrationDetailView } from "@/features/registrations/registration-detail";

export default async function RegistrationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, session] = await Promise.all([params, auth()]);
  return <RegistrationDetailView id={id} roles={session?.user?.roles ?? []} />;
}
