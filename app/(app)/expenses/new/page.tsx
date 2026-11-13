import { prisma } from "@/lib/db";
import { getLookups } from "@/lib/queries";
import { today } from "@/lib/dates";
import { expenseFormLookups, sp1, type SearchParams } from "@/lib/view";
import { ExpenseForm, type ExpenseInitial } from "@/components/ExpenseForm";
import { Card, LinkButton, PageHeader } from "@/components/ui";

export default async function NewExpense({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const lookups = await getLookups();
  const from = sp1(sp, "from");
  let initial: ExpenseInitial = { date: today() };
  let note: string | null = null;
  if (from) {
    const src =
      from === "last"
        ? await prisma.expense.findFirst({ where: { deletedAt: null, labourLog: null }, orderBy: { createdAt: "desc" } })
        : await prisma.expense.findUnique({ where: { id: Number(from) } });
    if (src) {
      initial = {
        date: src.date,
        categoryId: src.categoryId,
        subCategoryId: src.subCategoryId,
        stageId: src.stageId,
        vendorId: src.vendorId,
        agreementId: src.agreementId,
        materialId: src.materialId,
        description: src.description,
        note: src.note,
        quantity: src.quantity,
        unit: src.unit,
        unitPrice: src.unitPrice,
        amount: src.amount,
        paidBy: src.paidBy,
      };
      note = `Copied from "${src.description}". Change what differs and save.`;
    } else {
      note = "No earlier entry to copy.";
    }
  }
  const receiptId = Number(sp1(sp, "receipt")) || 0;
  const r = receiptId ? await prisma.receipt.findUnique({ where: { id: receiptId } }) : null;
  const currentStage = lookups.stages.filter((s) => s.status === "in_progress").at(-1);

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Add expense"
        subtitle={note ?? "Tip: amounts like 12.5 lakh or 50k work. Esc cancels, Enter saves."}
        actions={<LinkButton href="/expenses/collective/new">Many items on one slip? Add collective expense</LinkButton>}
      />
      <Card>
        <ExpenseForm
          lookups={expenseFormLookups(lookups)}
          initial={initial}
          defaultStageId={from ? null : (currentStage?.id ?? null)}
          receipt={r ? { id: r.id, url: `/api/receipts/${r.id}`, name: r.originalName } : null}
        />
      </Card>
    </div>
  );
}
