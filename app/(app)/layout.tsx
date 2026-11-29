import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { isPinEnabled, isUnlocked } from "@/lib/auth";
import { today } from "@/lib/dates";
import { getLookups } from "@/lib/queries";
import { expenseFormLookups } from "@/lib/view";
import { AppShell } from "@/components/Shell";
import { ActionButton } from "@/components/ActionForm";
import { LockIcon } from "@/components/icons";
import { lockNow } from "@/lib/actions/settings";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!(await isUnlocked())) redirect("/unlock");

  const [project, pinOn, lookups, inboxCount, pendingCount] = await Promise.all([
    prisma.project.findUnique({ where: { id: 1 } }),
    isPinEnabled(),
    getLookups(),
    prisma.receipt.count({ where: { deletedAt: null, expenses: { none: {} } } }),
    prisma.expense.count({ where: { deletedAt: null, paymentStatus: { in: ["partial", "credit"] } } }),
  ]);

  const currentStage = lookups.stages.filter((s) => s.status === "in_progress").at(-1);
  const defaults = {
    mistri: lookups.settings.defaultMistriRate,
    mazdoor: lookups.settings.defaultMazdoorRate,
  };

  return (
    <AppShell
      projectName={project?.name ?? "My House"}
      pinOn={pinOn}
      lookups={expenseFormLookups(lookups)}
      defaults={defaults}
      defaultStageId={currentStage?.id ?? null}
      today={today()}
      inboxCount={inboxCount}
      pendingCount={pendingCount}
      lockAction={
        <ActionButton
          action={lockNow}
          fields={{}}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm font-medium text-ink shadow-xs hover:bg-surface-2 cursor-pointer"
          testId="lock-now"
        >
          <LockIcon size={15} />
          <span className="sr-only sm:not-sr-only">Lock</span>
        </ActionButton>
      }
    >
      {children}
    </AppShell>
  );
}
