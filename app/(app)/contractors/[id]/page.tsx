import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { agreementSummaries, label } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { pkr } from "@/lib/format";
import { PRICING_LABELS, TRADE_LABELS } from "@/lib/view";
import { ActionForm } from "@/components/ActionForm";
import { Reveal } from "@/components/inputs";
import { AgreementFields } from "@/components/AgreementFields";
import { DeleteButton } from "@/components/DeleteButton";
import { History } from "@/components/History";
import { btnPrimary, Card, Empty, Field, inputCls, PageHeader, Progress, tableCls, td, tdR, th, thR } from "@/components/ui";
import { saveAgreement, saveContractor } from "@/lib/actions/people";

export default async function ContractorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await prisma.contractor.findUnique({ where: { id: Number(id) } });
  if (!c) notFound();
  const [ags, stages, settings] = await Promise.all([agreementSummaries({ contractorId: c.id }), prisma.stage.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" } }), getSettings()]);
  const stageOpts = stages.map((s) => ({ id: s.id, name: label(s, settings.showUrdu) }));
  return (
    <div>
      <PageHeader
        title={c.name}
        subtitle={`${TRADE_LABELS[c.trade] ?? c.trade}${c.phone ? ` · ${c.phone}` : ""}${c.deletedAt ? " · In Trash" : ""}`}
        actions={
          <>
            <Link href="/contractors" className="text-ink-2 hover:underline">
              All contractors
            </Link>
            {!c.deletedAt ? <DeleteButton entity="contractor" id={c.id} redirect="/contractors" /> : null}
          </>
        }
      />
      <Card title="Agreements" className="mb-5" pad={false} testId="agreements-card">
        {ags.length ? (
          <div className="overflow-x-auto">
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
              <thead>
                <tr>
                  <th className={th}>Scope</th>
                  <th className={th}>Pricing</th>
                  <th className={thR}>Agreed</th>
                  <th className={thR}>Paid</th>
                  <th className={thR}>Remaining</th>
                  <th className={th}>Work done</th>
                </tr>
              </thead>
              <tbody>
                {ags.map((a) => (
                  <tr key={a.id}>
                    <td className={td}>
                      <Link href={`/agreements/${a.id}`} className="font-medium hover:underline">
                        {a.scope}
                      </Link>
                      {a.stage ? <div className="text-xs text-muted">{label(a.stage, settings.showUrdu)}</div> : null}
                    </td>
                    <td className={td}>
                      {PRICING_LABELS[a.pricingType]}
                      {a.pricingType !== "lump_sum" ? <div className="text-xs text-muted num">{pkr(a.rate)} x {a.estimatedQuantity}</div> : null}
                    </td>
                    <td className={tdR}>{pkr(a.agreedTotal)}</td>
                    <td className={tdR}>{pkr(a.paid)}</td>
                    <td className={tdR + " font-semibold"}>{pkr(a.remaining)}</td>
                    <td className={td + " w-40"}>
                      <div className="mb-1 text-xs text-ink-2">{a.percentComplete}%</div>
                      <Progress value={a.percentComplete} max={100} label="Work done" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        ) : (
          <div className="p-4">
            <Empty>No agreements yet.</Empty>
          </div>
        )}
        {!c.deletedAt ? (
          <div className="border-t border-line p-4">
            <Reveal label="+ New agreement" testId="new-agreement">
              <ActionForm action={saveAgreement} className="space-y-3" testId="agreement-form">
                <input type="hidden" name="contractorId" value={c.id} />
                <AgreementFields stages={stageOpts} />
                <button type="submit" className={btnPrimary} data-testid="ag-save">
                  Save agreement
                </button>
              </ActionForm>
            </Reveal>
          </div>
        ) : null}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Contractor details">
          <ActionForm action={saveContractor} reset={false} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={c.id} />
            <Field label="Name">
              <input name="name" defaultValue={c.name} required className={inputCls} />
            </Field>
            <Field label="Phone">
              <input name="phone" defaultValue={c.phone} className={inputCls} />
            </Field>
            <Field label="Trade">
              <select name="trade" defaultValue={c.trade} className={inputCls}>
                {Object.entries(TRADE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Note">
              <input name="note" defaultValue={c.note} className={inputCls} />
            </Field>
            <div>
              <button type="submit" className={btnPrimary}>
                Save
              </button>
            </div>
          </ActionForm>
        </Card>
        <History entity="contractor" id={c.id} />
      </div>
    </div>
  );
}
