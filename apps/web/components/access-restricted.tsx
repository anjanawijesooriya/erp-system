import { Card, EmptyState } from "@erp/ui/card";
import { LockIcon } from "./icons";

/**
 * Drop-in replacement for a page's content when the signed-in user's role
 * doesn't grant the permission that page needs — e.g. a Cashier hitting
 * /accounting/reports directly by URL. Pages must check `can(...)`
 * themselves and render this instead of their real content; this
 * component has no guard of its own, it's just the message.
 */
export function AccessRestricted({ description }: { description?: string }) {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <Card>
        <EmptyState
          icon={<LockIcon className="h-5 w-5" />}
          title="You don't have access to this page."
          description={description ?? "Your role doesn't include this permission. Ask an owner or admin if you need access."}
        />
      </Card>
    </main>
  );
}
