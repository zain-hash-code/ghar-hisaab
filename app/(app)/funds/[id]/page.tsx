import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { ActionForm } from "@/components/ActionForm";
import { AmountInput } from "@/components/inputs";
import { DeleteButton } from "@/components/DeleteButton";
import { History } from "@/components/History";
import { btnPrimary, Card, Field, inputCls, PageHeader } from "@/components/ui";
import { saveFund } from "@/lib/actions/funds";

export default async function EditFund({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await prisma.fund.findUnique({ where: { id: Number(id) } });
  if (!f) notFound();
  const settings = await getSettings();
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Edit fund entry"
        subtitle={f.deletedAt ? "This entry is in Trash." : undefined}
        actions={
          <>
            <Link href="/funds" className="text-ink-2 hover:underline">
              Back to funds
            </Link>
            {!f.deletedAt ? <DeleteButton entity="fund" id={f.id} redirect="/funds" /> : null}
          </>
        }
      />
      <Card className="mb-5">
        <ActionForm action={saveFund} reset={false} cancelHref="/funds" className="grid gap-3 sm:grid-cols-2" testId="fund-edit-form">
          <input type="hidden" name="id" value={f.id} />
          <Field label="Date">
            <input type="date" name="date" defaultValue={f.date} required className={inputCls} />
          </Field>
          <Field label="Amount">
            <AmountInput name="amount" defaultValue={f.amount} required testId="fund-edit-amount" />
          </Field>
          <Field label="Method">
            <select name="method" defaultValue={f.method} className={inputCls}>
              {[...new Set([...settings.paymentMethods, f.method])].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
          <Field label="Note">
            <input name="note" defaultValue={f.note} className={inputCls} />
          </Field>
          <div>
            <button type="submit" className={btnPrimary} data-testid="fund-edit-save">
              Save changes
            </button>
          </div>
        </ActionForm>
      </Card>
      <History entity="fund" id={f.id} />
    </div>
  );
}
