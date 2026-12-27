import { PageHeader } from "@erp/ui/card";
import { LockIcon } from "@/components/icons";
import { PasswordForm } from "./password-form";

export default function PasswordSettingsPage() {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <PageHeader title="Change password" description="Update the password you sign in with." icon={<LockIcon className="h-5 w-5" />} />
      <PasswordForm />
    </main>
  );
}
