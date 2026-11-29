import Link from "next/link";
import { prisma } from "@/lib/db";
import { getLookups } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { fmtDate, fmtDateTime, today } from "@/lib/dates";
import { expenseFormLookups, sp1, type SearchParams } from "@/lib/view";
import { ActionForm } from "@/components/ActionForm";
import { ReceiptInput } from "@/components/inputs";
import { DeleteButton } from "@/components/DeleteButton";
import { ParchiWorkbench } from "@/components/ParchiWorkbench";
import { CheckIcon, ReceiptListIcon } from "@/components/icons";
import { btn, btnPrimary, Card, Empty, Field, inputCls, LinkButton, PageHeader } from "@/components/ui";
import { linkReceipt, uploadReceipts } from "@/lib/actions/receipts";

export default async function ReceiptsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const showAll = sp1(sp, "view") === "all";
  const [receipts, recent, inboxCount, lookups] = await Promise.all([
    prisma.receipt.findMany({
      where: { deletedAt: null, ...(showAll ? {} : { expenses: { none: {} } }) },
      include: { expenses: { include: { expense: true } } },
      orderBy: { uploadedAt: "desc" },
    }),
    prisma.expense.findMany({ where: { deletedAt: null }, orderBy: [{ date: "desc" }, { id: "desc" }], take: 150, select: { id: true, date: true, description: true, amount: true } }),
    prisma.receipt.count({ where: { deletedAt: null, expenses: { none: {} } } }),
    getLookups(),
  ]);

  const currentStageId = lookups.stages.filter((s) => s.status === "in_progress").at(-1)?.id ?? null;
  const workbenchReceipts = receipts.map((r) => ({
    id: r.id,
    originalName: r.originalName,
    mimeType: r.mimeType,
    note: r.note,
    uploadedAtLabel: fmtDateTime(r.uploadedAt),
  }));
  const recentExpenses = recent.map((e) => ({
    id: e.id,
    date: e.date,
    dateLabel: fmtDate(e.date),
    description: e.description,
    amount: e.amount,
    amountLabel: pkr(e.amount),
  }));

  return (
    <div>
      <PageHeader
        title="Receipts"
        subtitle="Drop parchi photos here first, then link them to expenses when you log them."
        actions={
          <div className="flex overflow-hidden rounded-lg border border-line bg-surface">
            <Link href="/receipts" className={`inline-flex items-center px-3 py-1.5 text-sm font-medium ${!showAll ? "bg-accent text-white" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`}>
              Inbox ({inboxCount})
            </Link>
            <Link href="/receipts?view=all" className={`inline-flex items-center px-3 py-1.5 text-sm font-medium ${showAll ? "bg-accent text-white" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`}>
              All receipts
            </Link>
          </div>
        }
      />
      <Card title="Add receipts to inbox" className="mb-5">
        <ActionForm action={uploadReceipts} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]" testId="receipt-upload">
          <Field label="Photos">
            <ReceiptInput testId="inbox-file" />
          </Field>
          <Field label="Note (optional)">
            <input name="note" className={inputCls} placeholder="e.g. Brother's WhatsApp, 20 Oct" />
          </Field>
          <button type="submit" className={btnPrimary} data-testid="inbox-upload">
            Upload
          </button>
        </ActionForm>
      </Card>

      {!showAll && receipts.length > 0 ? (
        <ParchiWorkbench
          receipts={workbenchReceipts}
          recentExpenses={recentExpenses}
          lookups={expenseFormLookups(lookups)}
          defaultDate={today()}
          defaultStageId={currentStageId}
        />
      ) : null}

      {receipts.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-testid="receipt-grid">
          {receipts.map((r) => (
            <div key={r.id} className="card min-w-0 overflow-hidden rounded-xl border border-line bg-surface shadow-xs" data-testid={`receipt-${r.id}`}>
              <a href={`/api/receipts/${r.id}`} target="_blank" rel="noreferrer" className="block bg-surface-2">
                {r.mimeType.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/receipts/${r.id}`} alt={r.originalName} className="h-44 w-full object-cover" />
                ) : (
                  <div className="flex h-44 flex-col items-center justify-center gap-1.5 text-muted">
                    <ReceiptListIcon size={28} />
                    <span className="text-xs font-semibold uppercase tracking-wider">PDF</span>
                  </div>
                )}
              </a>
              <div className="space-y-2.5 p-3.5 text-sm">
                <div className="truncate font-semibold text-ink" title={r.originalName}>
                  {r.originalName}
                </div>
                <div className="text-xs text-muted">
                  Added {fmtDateTime(r.uploadedAt)}
                  {r.note ? ` · ${r.note}` : ""}
                </div>
                {r.expenses.length ? (
                  <ul className="space-y-0.5 text-xs">
                    {r.expenses.map(({ expense: e }) => (
                      <li key={e.id} className="truncate">
                        Linked:{" "}
                        <Link href={`/expenses/${e.id}`} className="font-medium text-accent-ink hover:underline">
                          {e.description}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  <LinkButton href={`/expenses/new?receipt=${r.id}`}>Create expense</LinkButton>
                  <DeleteButton entity="receipt" id={r.id} />
                </div>
                <ActionForm action={linkReceipt} className="flex flex-col gap-2 sm:flex-row">
                  <input type="hidden" name="receiptId" value={r.id} />
                  <select name="expenseId" required className={inputCls} aria-label="Link to expense" defaultValue="">
                    <option value="" disabled>
                      Link to existing expense...
                    </option>
                    {recent.map((e) => (
                      <option key={e.id} value={e.id}>
                        {fmtDate(e.date)}, {e.description}, {pkr(e.amount)}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className={btn + " shrink-0"}>
                    Link
                  </button>
                </ActionForm>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty>
          {showAll ? (
            "No receipts yet."
          ) : (
            <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
              <CheckIcon size={16} className="text-good-ink" />
              Inbox is empty. Every receipt is linked to an expense.
            </span>
          )}
        </Empty>
      )}
    </div>
  );
}
