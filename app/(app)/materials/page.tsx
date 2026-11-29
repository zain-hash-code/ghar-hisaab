import Link from "next/link";
import { prisma } from "@/lib/db";
import { label, materialSummaries } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { pkr, qty } from "@/lib/format";
import { fmtDate, today } from "@/lib/dates";
import { ActionForm } from "@/components/ActionForm";
import { Reveal } from "@/components/inputs";
import { DeleteButton } from "@/components/DeleteButton";
import { AlertIcon, CheckIcon } from "@/components/icons";
import { Badge, btn, btnPrimary, Card, Empty, Field, inputCls, PageHeader, tableCls, td, tdR, th, thR } from "@/components/ui";
import { addCount, addUsage, saveMaterial } from "@/lib/actions/materials";

export default async function MaterialsPage() {
  const [mats, stages, settings, subs] = await Promise.all([
    materialSummaries(),
    prisma.stage.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" } }),
    getSettings(),
    prisma.subCategory.findMany({ where: { archived: false }, include: { category: true }, orderBy: [{ categoryId: "asc" }, { sortOrder: "asc" }] }),
  ]);
  const u = settings.showUrdu;
  const t = today();
  const usages = mats.flatMap((m) => m.usages.map((x) => ({ ...x, material: m }))).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30);
  const counts = mats.flatMap((m) => m.counts.map((x) => ({ ...x, material: m }))).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30);

  return (
    <div>
      <PageHeader title="Material stock" subtitle="Purchased quantities come from material expenses. Record usage and physical counts to catch leakage." />
      <Card pad={false} className="mb-5" testId="stock-table">
        {mats.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`}>
              <thead>
                <tr>
                  <th className={th}>Material</th>
                  <th className={thR}>Purchased</th>
                  <th className={thR}>Used</th>
                  <th className={thR}>On site (est.)</th>
                  <th className={thR}>Cost</th>
                  <th className={th}>Last count</th>
                  <th className={th}>Check</th>
                </tr>
              </thead>
              <tbody>
                {mats.map((m) => (
                  <tr key={m.id} data-testid={`stock-${m.name}`}>
                    <td className={`${td} card-span`} data-label="Material">
                      <Link href={`/expenses?material=${m.id}`} className="font-semibold text-ink hover:text-accent-ink hover:underline">
                        {m.name}
                      </Link>
                      <div className="text-xs text-muted">
                        in {m.unit}
                        {m.subCategory ? ` · from ${label(m.subCategory, u)} purchases` : ""}
                        {!m.tracked ? " · not tracked" : ""}
                      </div>
                    </td>
                    <td className={tdR} data-label="Purchased">
                      {qty(m.purchased)}
                    </td>
                    <td className={tdR} data-label="Used">
                      {qty(m.used)}
                    </td>
                    <td className={`${tdR} font-semibold`} data-label="On site (est.)" data-testid={`onsite-${m.name}`}>
                      {qty(m.onSite)}
                    </td>
                    <td className={tdR} data-label="Cost">
                      {pkr(m.cost)}
                    </td>
                    <td className={td} data-label="Last count">
                      {m.lastCount ? (
                        <div>
                          <span className="num">
                            {qty(m.lastCount.countedQuantity)} on {fmtDate(m.lastCount.date)}
                          </span>
                          {m.lastCount.difference ? (
                            <div className="mt-1">
                              <Badge tone="bad">
                                <AlertIcon size={12} /> {qty(m.lastCount.difference)} short of estimate
                              </Badge>
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-muted">Never counted</span>
                      )}
                    </td>
                    <td className={td} data-label="Check">
                      {m.flag === "negative" ? (
                        <Badge tone="bad">
                          <AlertIcon size={12} /> More used than bought
                        </Badge>
                      ) : m.flag === "high" ? (
                        <Badge tone="warn">
                          <AlertIcon size={12} /> Much unused stock
                        </Badge>
                      ) : (
                        <Badge tone="good">
                          <CheckIcon size={12} /> OK
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <Empty>No materials tracked.</Empty>
          </div>
        )}
      </Card>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card title="Record usage">
          <ActionForm action={addUsage} className="grid items-end gap-3 sm:grid-cols-2" testId="usage-form">
            <Field label="Material">
              <select name="materialId" required className={inputCls} data-testid="usage-material">
                {mats.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.unit})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Quantity used">
              <input name="quantity" required inputMode="decimal" className={`${inputCls} num`} data-testid="usage-qty" />
            </Field>
            <Field label="Date">
              <input type="date" name="date" defaultValue={t} className={inputCls} />
            </Field>
            <Field label="Stage">
              <select name="stageId" className={inputCls}>
                <option value="">No stage</option>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {label(s, u)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Note" className="sm:col-span-2">
              <input name="note" className={inputCls} placeholder="e.g. First floor walls" />
            </Field>
            <div className="sm:col-span-2">
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} data-testid="usage-save">
                Save usage
              </button>
            </div>
          </ActionForm>
        </Card>
        <Card title="Physical count">
          <ActionForm action={addCount} className="grid items-end gap-3 sm:grid-cols-2" testId="count-form">
            <Field label="Material">
              <select name="materialId" required className={inputCls} data-testid="count-material">
                {mats.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.unit})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Counted on site">
              <input name="countedQuantity" required inputMode="decimal" className={`${inputCls} num`} data-testid="count-qty" />
            </Field>
            <Field label="Date">
              <input type="date" name="date" defaultValue={t} className={inputCls} />
            </Field>
            <Field label="Note">
              <input name="note" className={inputCls} />
            </Field>
            <p className="text-xs text-muted sm:col-span-2">The count replaces the estimate. Any shortfall is recorded as wastage or discrepancy.</p>
            <div className="sm:col-span-2">
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} data-testid="count-save">
                Save count
              </button>
            </div>
          </ActionForm>
        </Card>
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card title="Recent usage" pad={false}>
          {usages.length ? (
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
              <table className={`${tableCls} mobile-cards`}>
                <thead>
                  <tr>
                    <th className={th}>Material</th>
                    <th className={th}>Date</th>
                    <th className={thR}>Quantity</th>
                    <th className={th}>Stage</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {usages.map((x) => (
                    <tr key={x.id}>
                      <td className={`${td} card-span`} data-label="Material">
                        <span className="font-medium">{x.material.name}</span>
                        {x.note ? <div className="text-xs text-muted">{x.note}</div> : null}
                      </td>
                      <td className={td} data-label="Date">
                        {fmtDate(x.date)}
                      </td>
                      <td className={tdR} data-label="Quantity">
                        {qty(x.quantity)} {x.material.unit}
                      </td>
                      <td className={td} data-label="Stage">
                        {x.stage ? label(x.stage, u) : <span className="text-muted">—</span>}
                      </td>
                      <td className={`${td} md:text-right`} data-label="Action">
                        <DeleteButton entity="usage" id={x.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-4 text-sm text-ink-2">No usage recorded.</p>
          )}
        </Card>
        <Card title="Counts and discrepancies" pad={false}>
          {counts.length ? (
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
              <table className={`${tableCls} mobile-cards`}>
                <thead>
                  <tr>
                    <th className={th}>Material</th>
                    <th className={th}>Date</th>
                    <th className={thR}>Expected</th>
                    <th className={thR}>Counted</th>
                    <th className={thR}>Difference</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {counts.map((x) => (
                    <tr key={x.id}>
                      <td className={`${td} card-span font-medium`} data-label="Material">
                        {x.material.name}
                      </td>
                      <td className={td} data-label="Date">
                        {fmtDate(x.date)}
                      </td>
                      <td className={tdR} data-label="Expected">
                        {qty(x.expectedQuantity)}
                      </td>
                      <td className={tdR} data-label="Counted">
                        {qty(x.countedQuantity)}
                      </td>
                      <td className={tdR} data-label="Difference">
                        {x.difference > 0 ? <Badge tone="bad">{qty(x.difference)} short</Badge> : qty(x.difference)}
                      </td>
                      <td className={`${td} card-span md:text-right`} data-label="Action">
                        <DeleteButton entity="count" id={x.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-4 text-sm text-ink-2">No physical counts yet.</p>
          )}
        </Card>
      </div>

      <Card title="Manage tracked materials">
        <div className="space-y-3">
          {mats.map((m) => (
            <div key={m.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface-2/20 p-3 sm:flex-row sm:items-center sm:border-0 sm:bg-transparent sm:p-0">
              <ActionForm action={saveMaterial} reset={false} className="grid flex-1 items-center gap-2 sm:grid-cols-[1fr_120px_1fr_auto_auto]">
                <input type="hidden" name="id" value={m.id} />
                <input name="name" defaultValue={m.name} className={inputCls} aria-label="Name" />
                <input name="unit" defaultValue={m.unit} className={inputCls} aria-label="Unit" list="units" />
                <select name="subCategoryId" defaultValue={m.subCategoryId ?? ""} className={inputCls} aria-label="Linked sub-category">
                  <option value="">No linked sub-category</option>
                  {subs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.category.name}: {s.name}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" name="tracked" defaultChecked={m.tracked} className="shrink-0" /> Tracked
                </label>
                <button type="submit" className={btn}>
                  Save
                </button>
              </ActionForm>
              <div className="flex justify-end sm:block">
                <DeleteButton entity="material" id={m.id} />
              </div>
            </div>
          ))}
        </div>
        <datalist id="units">
          {settings.units.map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
        <div className="mt-4 border-t border-line pt-4">
          <Reveal label="+ Track another material" testId="add-material">
            <ActionForm action={saveMaterial} className="grid items-end gap-3 sm:grid-cols-[1fr_120px_1fr_auto]">
              <Field label="Name">
                <input name="name" required className={inputCls} data-testid="new-material-name" />
              </Field>
              <Field label="Unit">
                <input name="unit" required className={inputCls} list="units" data-testid="new-material-unit" />
              </Field>
              <Field label="Linked sub-category">
                <select name="subCategoryId" className={inputCls}>
                  <option value="">None</option>
                  {subs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.category.name}: {s.name}
                    </option>
                  ))}
                </select>
              </Field>
              <div>
                <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} data-testid="new-material-save">
                  Add
                </button>
              </div>
            </ActionForm>
          </Reveal>
        </div>
      </Card>
    </div>
  );
}
