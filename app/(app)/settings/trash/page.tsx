import Link from "next/link";
import { prisma } from "@/lib/db";
import { pkr } from "@/lib/format";
import { fmtDate, fmtDateTime } from "@/lib/dates";
import type { Entity } from "@/lib/entities";
import { ActionButton } from "@/components/ActionForm";
import { Badge, Card, Empty, PageHeader, tableCls, td, tdR, th, thR } from "@/components/ui";
import { emptyTrash, purge, restore } from "@/lib/actions/trash";

type Row = { entity: Entity; kind: string; id: number; title: string; date?: string; amount?: number; deletedAt: Date };

export default async function TrashPage() {
  const d = { deletedAt: { not: null } } as const;
  const [funds, expenses, payments, vendors, contractors, agreements, schedule, materials, receipts, recons, adjustments, labour, usages, counts, stages, groups] = await Promise.all([
    prisma.fund.findMany({ where: d }),
    // Items of a deleted collective expense are listed once, under the collective expense.
    prisma.expense.findMany({ where: { ...d, labourLog: null, OR: [{ groupId: null }, { group: { deletedAt: null } }] } }),
    prisma.payment.findMany({ where: d, include: { expense: true } }),
    prisma.vendor.findMany({ where: d }),
    prisma.contractor.findMany({ where: d }),
    prisma.agreement.findMany({ where: d, include: { contractor: true } }),
    prisma.agreementSchedule.findMany({ where: d }),
    prisma.material.findMany({ where: d }),
    prisma.receipt.findMany({ where: d }),
    prisma.reconciliation.findMany({ where: d }),
    prisma.adjustment.findMany({ where: d }),
    prisma.labourLog.findMany({ where: d }),
    prisma.materialUsage.findMany({ where: d, include: { material: true } }),
    prisma.materialCount.findMany({ where: d, include: { material: true } }),
    prisma.stage.findMany({ where: d }),
    prisma.expenseGroup.findMany({ where: d, include: { expenses: { select: { amount: true, deletedAt: true } } } }),
  ]);
  const rows: Row[] = [
    ...funds.map((x) => ({ entity: "fund" as const, kind: "Fund", id: x.id, title: `Given via ${x.method}${x.note ? `: ${x.note}` : ""}`, date: x.date, amount: x.amount, deletedAt: x.deletedAt! })),
    ...expenses.map((x) => ({ entity: "expense" as const, kind: "Expense", id: x.id, title: x.description, date: x.date, amount: x.amount, deletedAt: x.deletedAt! })),
    ...groups.map((x) => ({
      entity: "collective" as const,
      kind: "Collective expense",
      id: x.id,
      title: x.title,
      date: x.date,
      amount: x.expenses.filter((i) => i.deletedAt?.getTime() === x.deletedAt!.getTime()).reduce((a, i) => a + i.amount, 0),
      deletedAt: x.deletedAt!,
    })),
    ...payments.map((x) => ({ entity: "payment" as const, kind: "Payment", id: x.id, title: `Payment for ${x.expense.description}`, date: x.date, amount: x.amount, deletedAt: x.deletedAt! })),
    ...vendors.map((x) => ({ entity: "vendor" as const, kind: "Vendor", id: x.id, title: x.name, deletedAt: x.deletedAt! })),
    ...contractors.map((x) => ({ entity: "contractor" as const, kind: "Contractor", id: x.id, title: x.name, deletedAt: x.deletedAt! })),
    ...agreements.map((x) => ({ entity: "agreement" as const, kind: "Agreement", id: x.id, title: `${x.contractor.name}: ${x.scope}`, amount: x.agreedTotal, deletedAt: x.deletedAt! })),
    ...schedule.map((x) => ({ entity: "schedule" as const, kind: "Planned installment", id: x.id, title: x.note || "Planned installment", date: x.dueDate, amount: x.amount, deletedAt: x.deletedAt! })),
    ...materials.map((x) => ({ entity: "material" as const, kind: "Material", id: x.id, title: x.name, deletedAt: x.deletedAt! })),
    ...receipts.map((x) => ({ entity: "receipt" as const, kind: "Receipt", id: x.id, title: x.originalName, deletedAt: x.deletedAt! })),
    ...recons.map((x) => ({ entity: "reconciliation" as const, kind: "Reconciliation", id: x.id, title: `Reported ${pkr(x.reportedBalance)}, gap ${pkr(x.gap)}`, date: x.date, deletedAt: x.deletedAt! })),
    ...adjustments.map((x) => ({ entity: "adjustment" as const, kind: "Adjustment", id: x.id, title: x.note || x.reason, date: x.date, amount: x.amount, deletedAt: x.deletedAt! })),
    ...labour.map((x) => ({ entity: "labour" as const, kind: "Labour log", id: x.id, title: `Labour ${x.dateFrom}`, date: x.dateFrom, amount: x.total, deletedAt: x.deletedAt! })),
    ...usages.map((x) => ({ entity: "usage" as const, kind: "Material usage", id: x.id, title: `${x.quantity} ${x.material.unit} ${x.material.name}`, date: x.date, deletedAt: x.deletedAt! })),
    ...counts.map((x) => ({ entity: "count" as const, kind: "Stock count", id: x.id, title: `${x.countedQuantity} ${x.material.unit} ${x.material.name}`, date: x.date, deletedAt: x.deletedAt! })),
    ...stages.map((x) => ({ entity: "stage" as const, kind: "Stage", id: x.id, title: x.name, deletedAt: x.deletedAt! })),
  ].sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());

  const tabCls = (active: boolean) =>
    `inline-flex items-center rounded-lg px-3 py-2 text-sm transition-colors sm:rounded-b-none sm:rounded-t-lg sm:border-b-2 ${
      active
        ? "bg-accent-soft/75 font-semibold text-accent-ink sm:border-accent sm:bg-transparent"
        : "text-ink-2 hover:bg-surface-2 hover:text-ink sm:border-transparent"
    }`;

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Trash"
        subtitle="Deleted items can be restored. Deleting permanently cannot be undone."
        actions={
          rows.length ? (
            <ActionButton action={emptyTrash} fields={{}} confirm="Delete everything in Trash forever?" className="rounded-lg border border-critical px-3 py-1.5 text-sm font-semibold text-critical-ink hover:bg-critical/10" testId="empty-trash">
              Empty trash
            </ActionButton>
          ) : null
        }
      />
      <nav aria-label="Settings sections" className="no-print mb-5 flex flex-wrap gap-1.5 border-b border-line pb-2 sm:gap-1 sm:pb-0">
        <Link href="/settings" className={tabCls(false)}>
          General
        </Link>
        <Link href="/settings/categories" className={tabCls(false)}>
          Categories
        </Link>
        <Link href="/settings/backup" className={tabCls(false)} data-testid="goto-backup">
          Backup and restore
        </Link>
        <Link href="/settings/trash" className={tabCls(true)} aria-current="page" data-testid="goto-trash">
          Trash
        </Link>
      </nav>

      <Card pad={false}>
        {rows.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`} data-testid="trash-table">
              <thead>
                <tr>
                  <th className={th}>Item</th>
                  <th className={th}>Type</th>
                  <th className={th}>Date</th>
                  <th className={thR}>Amount</th>
                  <th className={th}>Deleted</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.entity}-${r.id}`} data-testid={`trash-${r.entity}-${r.id}`}>
                    <td className={`${td} card-span font-medium`} data-label="Item">
                      {r.title}
                    </td>
                    <td className={td} data-label="Type">
                      <Badge>{r.kind}</Badge>
                    </td>
                    <td className={td} data-label="Date">
                      {r.date ? fmtDate(r.date) : <span className="text-muted">—</span>}
                    </td>
                    <td className={tdR} data-label="Amount">
                      {r.amount !== undefined ? pkr(r.amount) : <span className="text-muted">—</span>}
                    </td>
                    <td className={`${td} text-xs text-muted`} data-label="Deleted">
                      {fmtDateTime(r.deletedAt)}
                    </td>
                    <td className={`${td} card-span whitespace-nowrap md:text-right`} data-label="Actions">
                      <span className="inline-flex flex-wrap items-center gap-2 md:justify-end">
                        <ActionButton action={restore} fields={{ entity: r.entity, id: r.id }} className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-accent-ink hover:bg-surface-2 md:border-0" testId={`restore-${r.entity}-${r.id}`}>
                          Restore
                        </ActionButton>
                        <ActionButton action={purge} fields={{ entity: r.entity, id: r.id }} confirm="Delete forever?" className="rounded-lg border border-critical/30 px-2.5 py-1 text-xs font-medium text-critical-ink hover:bg-critical/10 md:border-0" testId={`purge-${r.entity}-${r.id}`}>
                          Delete forever
                        </ActionButton>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <Empty>Trash is empty.</Empty>
          </div>
        )}
      </Card>
    </div>
  );
}
