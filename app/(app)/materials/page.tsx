import Link from "next/link";
import { prisma } from "@/lib/db";
import { label, materialSummaries } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { pkr, qty } from "@/lib/format";
import { fmtDate, today } from "@/lib/dates";
import { ActionForm } from "@/components/ActionForm";
import { Reveal } from "@/components/inputs";
import { DeleteButton } from "@/components/DeleteButton";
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
          <div className="overflow-x-auto">
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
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
                    <td className={td}>
                      <Link href={`/expenses?material=${m.id}`} className="font-medium hover:underline">
                        {m.name}
                      </Link>
                      <div className="text-xs text-muted">
                        in {m.unit}
                        {m.subCategory ? ` · from ${label(m.subCategory, u)} purchases` : ""}
                        {!m.tracked ? " · not tracked" : ""}
                      </div>
                    </td>
                    <td className={tdR}>{qty(m.purchased)}</td>
                    <td className={tdR}>{qty(m.used)}</td>
                    <td className={tdR + " font-semibold"} data-testid={`onsite-${m.name}`}>
                      {qty(m.onSite)}
                    </td>
                    <td className={tdR}>{pkr(m.cost)}</td>
                    <td className={td}>
                      {m.lastCount ? (
                        <>
                          {qty(m.lastCount.countedQuantity)} on {fmtDate(m.lastCount.date)}
                          {m.lastCount.difference ? <div className="text-xs text-critical-ink">{qty(m.lastCount.difference)} short of estimate</div> : null}
                        </>
                      ) : (
                        <span className="text-muted">Never counted</span>
                      )}
                    </td>
                    <td className={td}>
                      {m.flag === "negative" ? <Badge tone="bad">▲ More used than bought</Badge> : m.flag === "high" ? <Badge tone="warn">! Much unused stock</Badge> : <Badge tone="good">✓ OK</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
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
              <input name="quantity" required inputMode="decimal" className={inputCls + " num"} data-testid="usage-qty" />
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
            <button type="submit" className={btnPrimary} data-testid="usage-save">
              Save usage
            </button>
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
              <input name="countedQuantity" required inputMode="decimal" className={inputCls + " num"} data-testid="count-qty" />
            </Field>
            <Field label="Date">
              <input type="date" name="date" defaultValue={t} className={inputCls} />
            </Field>
            <Field label="Note">
              <input name="note" className={inputCls} />
            </Field>
            <p className="text-xs text-muted sm:col-span-2">The count replaces the estimate. Any shortfall is recorded as wastage or discrepancy.</p>
            <button type="submit" className={btnPrimary} data-testid="count-save">
              Save count
            </button>
          </ActionForm>
        </Card>
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card title="Recent usage" pad={false}>
          {usages.length ? (
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Material</th>
                  <th className={thR}>Quantity</th>
                  <th className={th}>Stage</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {usages.map((x) => (
                  <tr key={x.id}>
                    <td className={td}>{fmtDate(x.date)}</td>
                    <td className={td}>
                      {x.material.name}
                      {x.note ? <div className="text-xs text-muted">{x.note}</div> : null}
                    </td>
                    <td className={tdR}>
                      {qty(x.quantity)} {x.material.unit}
                    </td>
                    <td className={td}>{x.stage ? label(x.stage, u) : ""}</td>
                    <td className={td + " text-right"}>
                      <DeleteButton entity="usage" id={x.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          ) : (
            <p className="p-4 text-ink-2">No usage recorded.</p>
          )}
        </Card>
        <Card title="Counts and discrepancies" pad={false}>
          {counts.length ? (
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Material</th>
                  <th className={thR}>Expected</th>
                  <th className={thR}>Counted</th>
                  <th className={thR}>Difference</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {counts.map((x) => (
                  <tr key={x.id}>
                    <td className={td}>{fmtDate(x.date)}</td>
                    <td className={td}>{x.material.name}</td>
                    <td className={tdR}>{qty(x.expectedQuantity)}</td>
                    <td className={tdR}>{qty(x.countedQuantity)}</td>
                    <td className={tdR + (x.difference > 0 ? " text-critical-ink" : "")}>{qty(x.difference)}</td>
                    <td className={td + " text-right"}>
                      <DeleteButton entity="count" id={x.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          ) : (
            <p className="p-4 text-ink-2">No physical counts yet.</p>
          )}
        </Card>
      </div>

      <Card title="Manage tracked materials">
        <div className="space-y-2">
          {mats.map((m) => (
            <div key={m.id} className="flex items-center gap-2">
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
              <label className="flex items-center gap-1 text-sm">
                <input type="checkbox" name="tracked" defaultChecked={m.tracked} /> Tracked
              </label>
              <button type="submit" className={btn}>
                Save
              </button>
            </ActionForm>
            <DeleteButton entity="material" id={m.id} />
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
            <ActionForm action={saveMaterial} className="grid items-end gap-2 sm:grid-cols-[1fr_120px_1fr_auto]">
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
              <button type="submit" className={btnPrimary} data-testid="new-material-save">
                Add
              </button>
            </ActionForm>
          </Reveal>
        </div>
      </Card>
    </div>
  );
}
