import { prisma } from "@/lib/db";
import { label, listExpensesLite } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { pct, pkr } from "@/lib/format";
import { fmtDateTime } from "@/lib/dates";
import { budgetHealth } from "@/lib/calc";
import { ActionButton, ActionForm } from "@/components/ActionForm";
import { AmountInput, Reveal } from "@/components/inputs";
import { DeleteButton } from "@/components/DeleteButton";
import { Badge, btn, btnPrimary, Card, Field, HealthLabel, inputCls, PageHeader, Progress, tableCls, td, tdR, th, thR } from "@/components/ui";
import { moveStage, saveStage, setCategoryBudget, setProjectBudget } from "@/lib/actions/budget";

export default async function BudgetsPage() {
  const [project, stages, categories, catBudgets, revisions, settings, exps] = await Promise.all([
    prisma.project.findUniqueOrThrow({ where: { id: 1 } }),
    prisma.stage.findMany({ where: { deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.category.findMany({ where: { archived: false }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.categoryBudget.findMany({ include: { category: true, stage: true } }),
    prisma.budgetRevision.findMany({ orderBy: { id: "desc" }, take: 50 }),
    getSettings(),
    listExpensesLite({ deletedAt: null }),
  ]);
  const u = settings.showUrdu;
  const spentStage = new Map<number | null, number>();
  const spentCat = new Map<number, number>();
  const spentCatStage = new Map<string, number>();
  for (const e of exps) {
    spentStage.set(e.stageId, (spentStage.get(e.stageId) ?? 0) + e.amount);
    spentCat.set(e.categoryId, (spentCat.get(e.categoryId) ?? 0) + e.amount);
    const k = `${e.categoryId}:${e.stageId}`;
    spentCatStage.set(k, (spentCatStage.get(k) ?? 0) + e.amount);
  }
  const totalSpent = exps.reduce((a, e) => a + e.amount, 0);
  const stageSum = stages.reduce((a, s) => a + s.budget, 0);
  const diff = project.totalBudget - stageSum;
  const overall = catBudgets.filter((b) => b.stageId === null);
  const perStage = catBudgets.filter((b) => b.stageId !== null);

  return (
    <div>
      <PageHeader title="Budgets and stages" subtitle="Set the total budget, split it into construction stages, and compare with actual spending." />

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card title="Total project budget">
          <ActionForm action={setProjectBudget} reset={false} className="grid items-start gap-3 sm:grid-cols-[1fr_1fr_auto]" testId="total-budget-form">
            <Field label="Total budget">
              <AmountInput name="totalBudget" defaultValue={project.totalBudget || ""} required testId="total-budget" />
            </Field>
            <Field label="Reason for change (optional)">
              <input name="reason" className={inputCls} placeholder="e.g. Steel prices went up" />
            </Field>
            <div className="sm:pt-5">
              <button type="submit" className={btnPrimary} data-testid="total-budget-save">
                Save
              </button>
            </div>
          </ActionForm>
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-2">Spent so far</span>
              <span className="num">
                {pkr(totalSpent)} ({pct(totalSpent, project.totalBudget)}%)
              </span>
            </div>
            <Progress value={totalSpent} max={project.totalBudget} health={budgetHealth(project.totalBudget, totalSpent)} label="Total budget used" />
            <div className="flex justify-between">
              <span className="text-ink-2">Sum of stage budgets</span>
              <span className="num">{pkr(stageSum)}</span>
            </div>
            {project.totalBudget > 0 && diff !== 0 ? (
              <p className="rounded-md bg-warning/15 px-3 py-2 text-warning-ink" data-testid="budget-mismatch">
                ! Stage budgets {diff > 0 ? `are ${pkr(diff)} less than` : `exceed`} the total budget{diff < 0 ? ` by ${pkr(-diff)}` : ""}.
              </p>
            ) : null}
          </div>
        </Card>

        <Card title="Budget vs actual by stage" pad={false}>
          <div className="overflow-x-auto">
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls} data-testid="bva-table">
              <thead>
                <tr>
                  <th className={th}>Stage</th>
                  <th className={thR}>Budget</th>
                  <th className={thR}>Actual</th>
                  <th className={thR}>Variance</th>
                  <th className={thR}>%</th>
                </tr>
              </thead>
              <tbody>
                {stages.map((s) => {
                  const actual = spentStage.get(s.id) ?? 0;
                  const v = s.budget - actual;
                  return (
                    <tr key={s.id}>
                      <td className={td}>{label(s, u)}</td>
                      <td className={tdR}>{pkr(s.budget)}</td>
                      <td className={tdR}>{pkr(actual)}</td>
                      <td className={tdR + (v < 0 ? " text-critical-ink" : "")}>{pkr(v)}</td>
                      <td className={tdR}>{s.budget ? `${pct(actual, s.budget)}%` : ""}</td>
                    </tr>
                  );
                })}
                {spentStage.get(null) ? (
                  <tr>
                    <td className={td + " text-ink-2"}>No stage</td>
                    <td className={tdR} />
                    <td className={tdR}>{pkr(spentStage.get(null) ?? 0)}</td>
                    <td className={tdR} />
                    <td className={tdR} />
                  </tr>
                ) : null}
              </tbody>
            </table></div>
          </div>
        </Card>
      </div>

      <Card title="Stages" className="mb-5" testId="stages-card">
        <div className="space-y-3">
          {stages.map((s, i) => {
            const actual = spentStage.get(s.id) ?? 0;
            return (
              <div key={s.id} className="rounded-md border border-line p-3" data-testid={`stage-edit-${s.id}`}>
                <ActionForm action={saveStage} reset={false} className="grid items-end gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  <input type="hidden" name="id" value={s.id} />
                  <Field label="Stage">
                    <input name="name" defaultValue={s.name} required className={inputCls} />
                  </Field>
                  <Field label="Urdu name">
                    <input name="urduName" defaultValue={s.urduName} className={inputCls} />
                  </Field>
                  <Field label="Status">
                    <select name="status" defaultValue={s.status} className={inputCls} data-testid={`stage-status-${s.id}`}>
                      <option value="not_started">Not started</option>
                      <option value="in_progress">In progress</option>
                      <option value="complete">Complete</option>
                    </select>
                  </Field>
                  <Field label="Start">
                    <input type="date" name="startDate" defaultValue={s.startDate ?? ""} className={inputCls} />
                  </Field>
                  <Field label="End">
                    <input type="date" name="endDate" defaultValue={s.endDate ?? ""} className={inputCls} />
                  </Field>
                  <Field label="Budget">
                    <AmountInput name="budget" defaultValue={s.budget || ""} placeholder="0" testId={`stage-budget-${s.id}`} />
                  </Field>
                  <div className="flex gap-1">
                    <input name="reason" placeholder="Reason" aria-label="Reason for budget change" className={inputCls + " w-28"} />
                    <button type="submit" className={btn} data-testid={`stage-save-${s.id}`}>
                      Save
                    </button>
                  </div>
                </ActionForm>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-2">
                  <span className="num">Spent {pkr(actual)}</span>
                  {s.budget || actual ? <HealthLabel health={budgetHealth(s.budget, actual)} /> : null}
                  <span className="ml-auto flex items-center gap-1">
                    {i > 0 ? (
                      <ActionButton action={moveStage} fields={{ id: s.id, dir: "up" }} className="rounded px-2 py-0.5 hover:bg-surface-2">
                        ↑ Up
                      </ActionButton>
                    ) : null}
                    {i < stages.length - 1 ? (
                      <ActionButton action={moveStage} fields={{ id: s.id, dir: "down" }} className="rounded px-2 py-0.5 hover:bg-surface-2">
                        ↓ Down
                      </ActionButton>
                    ) : null}
                    <DeleteButton entity="stage" id={s.id} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <Reveal label="+ Add stage" testId="add-stage">
            <ActionForm action={saveStage} className="grid items-end gap-2 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="Stage name">
                <input name="name" required className={inputCls} data-testid="new-stage-name" />
              </Field>
              <Field label="Urdu name">
                <input name="urduName" className={inputCls} />
              </Field>
              <Field label="Status">
                <select name="status" className={inputCls}>
                  <option value="not_started">Not started</option>
                  <option value="in_progress">In progress</option>
                  <option value="complete">Complete</option>
                </select>
              </Field>
              <Field label="Budget">
                <AmountInput name="budget" placeholder="0" />
              </Field>
              <button type="submit" className={btnPrimary} data-testid="new-stage-save">
                Add stage
              </button>
            </ActionForm>
          </Reveal>
        </div>
      </Card>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card title="Category budgets (whole project)" pad={false} testId="cat-budgets">
          <div className="divide-y divide-line">
            {categories.map((c) => {
              const b = overall.find((x) => x.categoryId === c.id);
              const spent = spentCat.get(c.id) ?? 0;
              return (
                <ActionForm key={c.id} action={setCategoryBudget} reset={false} className="grid items-center gap-2 px-4 py-2 sm:grid-cols-[1fr_150px_auto]">
                  <input type="hidden" name="categoryId" value={c.id} />
                  <div>
                    <div className="font-medium">{label(c, u)}</div>
                    <div className="flex items-center gap-2 text-xs text-ink-2">
                      <span className="num">Spent {pkr(spent)}</span>
                      {b ? <HealthLabel health={budgetHealth(b.amount, spent)} /> : null}
                    </div>
                  </div>
                  <AmountInput name="amount" defaultValue={b?.amount ?? ""} placeholder="No budget" testId={`cat-budget-${c.id}`} />
                  <button type="submit" className={btn} data-testid={`cat-budget-save-${c.id}`}>
                    Save
                  </button>
                </ActionForm>
              );
            })}
          </div>
        </Card>

        <Card title="Category budgets within a stage" testId="cat-stage-budgets">
          <ActionForm action={setCategoryBudget} className="mb-4 grid items-end gap-2 sm:grid-cols-[1fr_1fr_140px_auto]">
            <Field label="Category">
              <select name="categoryId" required className={inputCls}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {label(c, u)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Stage">
              <select name="stageId" required className={inputCls}>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {label(s, u)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Budget">
              <AmountInput name="amount" required placeholder="0 removes" />
            </Field>
            <button type="submit" className={btnPrimary}>
              Set
            </button>
          </ActionForm>
          {perStage.length ? (
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
              <thead>
                <tr>
                  <th className={th}>Category in stage</th>
                  <th className={thR}>Budget</th>
                  <th className={thR}>Spent</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {perStage.map((b) => {
                  const spent = spentCatStage.get(`${b.categoryId}:${b.stageId}`) ?? 0;
                  return (
                    <tr key={b.id}>
                      <td className={td}>
                        {label(b.category, u)} <span className="text-muted">in</span> {b.stage ? label(b.stage, u) : ""}
                      </td>
                      <td className={tdR}>{pkr(b.amount)}</td>
                      <td className={tdR}>{pkr(spent)}</td>
                      <td className={td}>
                        <HealthLabel health={budgetHealth(b.amount, spent)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          ) : (
            <p className="text-ink-2">None set. Example: Materials in Grey Structure.</p>
          )}
        </Card>
      </div>

      <Card title="Budget revisions" pad={false} testId="revisions">
        {revisions.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
            <thead>
              <tr>
                <th className={th}>When</th>
                <th className={th}>Budget</th>
                <th className={thR}>From</th>
                <th className={thR}>To</th>
                <th className={thR}>Change</th>
                <th className={th}>Reason</th>
              </tr>
            </thead>
            <tbody>
              {revisions.map((r) => (
                <tr key={r.id}>
                  <td className={td + " whitespace-nowrap"}>{fmtDateTime(r.createdAt)}</td>
                  <td className={td}>{r.label}</td>
                  <td className={tdR}>{pkr(r.oldAmount)}</td>
                  <td className={tdR}>{pkr(r.newAmount)}</td>
                  <td className={tdR}>
                    <Badge tone={r.newAmount > r.oldAmount ? "warn" : "good"}>
                      {r.newAmount > r.oldAmount ? "+" : ""}
                      {pkr(r.newAmount - r.oldAmount)}
                    </Badge>
                  </td>
                  <td className={td}>{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : (
          <p className="p-4 text-ink-2">Every budget change will be listed here.</p>
        )}
      </Card>
    </div>
  );
}
