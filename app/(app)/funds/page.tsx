import Link from "next/link";
import { prisma } from "@/lib/db";
import { getBalance } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { pkr } from "@/lib/format";
import { fmtDate, today } from "@/lib/dates";
import { sp1, type SearchParams } from "@/lib/view";
import { ActionForm } from "@/components/ActionForm";
import { AmountInput } from "@/components/inputs";
import { DeleteButton } from "@/components/DeleteButton";
import { btn, btnPrimary, Card, Empty, Field, inputCls, PageHeader, Stat, tableCls, td, tdR, th, thR } from "@/components/ui";
import { saveFund } from "@/lib/actions/funds";

export default async function FundsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const from = sp1(sp, "from");
  const to = sp1(sp, "to");
  const method = sp1(sp, "method");
  const [settings, balance] = await Promise.all([getSettings(), getBalance()]);
  const all = await prisma.fund.findMany({ where: { deletedAt: null }, orderBy: [{ date: "asc" }, { id: "asc" }] });
  let running = 0;
  const withRunning = all.map((f) => {
    running += f.amount;
    return { ...f, running };
  });
  const rows = withRunning.filter((f) => (!from || f.date >= from) && (!to || f.date <= to) && (!method || f.method === method)).reverse();
  const filteredTotal = rows.reduce((a, f) => a + f.amount, 0);

  return (
    <div>
      <PageHeader title="Funds given to brother" subtitle="Every handover of money, with a running total." />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Stat label="Total given" value={pkr(balance.given)} accent="info" testId="funds-total" />
        <Stat label="Spent by brother" value={pkr(balance.brotherPaid)} accent="warn" sub="Payments he made from this cash" />
        <Stat
          label="Cash with brother now"
          value={pkr(balance.expected)}
          accent={balance.expected < 0 ? "bad" : "good"}
          tone={balance.expected < 0 ? "bad" : undefined}
          sub={balance.adjustments ? `After ${pkr(balance.adjustments)} of adjustments` : undefined}
        />
      </div>

      <Card title="Add a handover" className="mb-5">
        <ActionForm action={saveFund} className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-[160px_200px_180px_1fr_auto]" testId="fund-form">
          <Field label="Date">
            <input type="date" name="date" defaultValue={today()} required className={inputCls} data-testid="fund-date" autoFocus={sp1(sp, "add") === "1"} />
          </Field>
          <Field label="Amount">
            <AmountInput name="amount" required testId="fund-amount" />
          </Field>
          <Field label="Method">
            <select name="method" className={inputCls} data-testid="fund-method">
              {settings.paymentMethods.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
          <Field label="Note">
            <input name="note" className={inputCls} placeholder="e.g. For cement and bricks" data-testid="fund-note" />
          </Field>
          <div className="sm:pt-5">
            <button type="submit" className={btnPrimary} data-testid="fund-save">
              Save
            </button>
          </div>
        </ActionForm>
      </Card>

      <Card
        title="History"
        pad={false}
        actions={
          <form className="flex w-full flex-wrap items-center gap-2 sm:w-auto" method="get">
            <input type="date" name="from" defaultValue={from ?? ""} className={inputCls + " w-full sm:w-auto"} aria-label="From" />
            <input type="date" name="to" defaultValue={to ?? ""} className={inputCls + " w-full sm:w-auto"} aria-label="To" />
            <select name="method" defaultValue={method ?? ""} className={inputCls + " w-full sm:w-auto"} aria-label="Method">
              <option value="">All methods</option>
              {settings.paymentMethods.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <button className={btn}>Filter</button>
            {from || to || method ? (
              <Link href="/funds" className="inline-flex items-center px-2 text-ink-2 hover:underline">
                Clear
              </Link>
            ) : null}
          </form>
        }
      >
        {rows.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`} data-testid="funds-table">
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={thR}>Amount</th>
                  <th className={th}>Method</th>
                  <th className={th}>Note</th>
                  <th className={thR}>Running total</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {rows.map((f) => (
                  <tr key={f.id}>
                    <td className={td + " whitespace-nowrap"} data-label="Date">
                      {fmtDate(f.date)}
                    </td>
                    <td className={tdR + " font-semibold"} data-label="Amount">
                      {pkr(f.amount)}
                    </td>
                    <td className={td} data-label="Method">
                      {f.method}
                    </td>
                    <td className={td + " card-span"} data-label="Note">
                      {f.note || <span className="text-muted md:hidden">—</span>}
                    </td>
                    <td className={tdR + " text-ink-2"} data-label="Running total">
                      {pkr(f.running)}
                    </td>
                    <td className={td + " whitespace-nowrap text-right card-span"}>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Link href={`/funds/${f.id}`} className="inline-flex items-center rounded px-2.5 py-1 text-xs font-medium text-accent-ink hover:bg-surface-2">
                          Edit
                        </Link>
                        <DeleteButton entity="fund" id={f.id} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line font-semibold">
                  <td className={td}>{rows.length} entries</td>
                  <td className={tdR}>{pkr(filteredTotal)}</td>
                  <td colSpan={4} />
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <Empty>No funds recorded{from || to || method ? " for this filter" : " yet"}.</Empty>
          </div>
        )}
      </Card>
    </div>
  );
}
