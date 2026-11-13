import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getLookups } from "@/lib/queries";
import { expenseFormLookups } from "@/lib/view";
import { ExpenseForm } from "@/components/ExpenseForm";
import { Card, PageHeader } from "@/components/ui";

export default async function EditExpense({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = await prisma.expense.findUnique({ where: { id: Number(id) }, include: { labourLog: true } });
  if (!e) notFound();
  if (e.labourLog) redirect(`/labour/${e.labourLog.id}`);
  const lookups = await getLookups({ includeArchived: true });
  return (
    <div className="max-w-5xl">
      <PageHeader title="Edit expense" />
      <Card>
        <ExpenseForm
          lookups={expenseFormLookups(lookups)}
          initial={{
            id: e.id,
            date: e.date,
            categoryId: e.categoryId,
            subCategoryId: e.subCategoryId,
            stageId: e.stageId,
            vendorId: e.vendorId,
            agreementId: e.agreementId,
            materialId: e.materialId,
            description: e.description,
            note: e.note,
            quantity: e.quantity,
            unit: e.unit,
            unitPrice: e.unitPrice,
            amount: e.amount,
            paidBy: e.paidBy,
            dueDate: e.dueDate,
          }}
        />
      </Card>
    </div>
  );
}
