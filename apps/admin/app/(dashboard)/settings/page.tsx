import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { BankSettings } from "@/features/settings/bank-settings";

export default async function SettingsPage() {
  const session = await auth();
  const canWrite = hasPermission(session?.user?.roles ?? [], "SETTINGS_WRITE");
  return <BankSettings canWrite={canWrite} />;
}
