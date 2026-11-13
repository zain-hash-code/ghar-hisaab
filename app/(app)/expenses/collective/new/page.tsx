import { getLookups } from "@/lib/queries";
import { today } from "@/lib/dates";
import { expenseFormLookups, suggestTargets } from "@/lib/view";
import { CollectiveForm } from "@/components/CollectiveForm";
import { Card, PageHeader } from "@/components/ui";

export default async function NewCollective() {
  const lookups = await getLookups();
  const currentStage = lookups.stages.filter((s) => s.status === "in_progress").at(-1);
  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Add collective expense"
        subtitle="One slip or bill with many items, like bricks, sand, cement and labour together. Each item keeps its own category, so budgets and reports stay right."
      />
      <Card>
        <CollectiveForm lookups={expenseFormLookups(lookups)} targets={suggestTargets(lookups)} today={today()} defaultStageId={currentStage?.id ?? null} />
      </Card>
    </div>
  );
}
