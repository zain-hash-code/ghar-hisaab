import { notFound } from "next/navigation";
import { getCollective, getLookups } from "@/lib/queries";
import { today } from "@/lib/dates";
import { expenseFormLookups, suggestTargets } from "@/lib/view";
import { CollectiveForm } from "@/components/CollectiveForm";
import { Card, PageHeader } from "@/components/ui";

export default async function EditCollective({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = await getCollective(Number(id));
  if (!g || g.deletedAt) notFound();
  const lookups = await getLookups({ includeArchived: true });
  const first = g.items[0];
  return (
    <div className="max-w-6xl">
      <PageHeader title="Edit collective expense" subtitle="Removing an item moves it to Trash. Payments on existing items are kept." />
      <Card>
        <CollectiveForm
          lookups={expenseFormLookups(lookups)}
          targets={suggestTargets(lookups)}
          today={today()}
          initial={{
            id: g.id,
            date: g.date,
            title: g.title,
            note: g.note,
            stageId: first?.stageId ?? null,
            vendorId: first?.vendorId ?? null,
            paidBy: first?.paidBy ?? "brother",
            allPaid: g.items.every((i) => i.paymentStatus === "paid"),
            lines: g.items.map((i) => ({
              id: i.id,
              description: i.description,
              categoryId: i.categoryId,
              subCategoryId: i.subCategoryId,
              quantity: i.quantity,
              unit: i.unit,
              amount: i.amount,
            })),
          }}
        />
      </Card>
    </div>
  );
}
