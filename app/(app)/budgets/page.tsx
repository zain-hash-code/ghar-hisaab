import { prisma } from "@/lib/db";
import { label, listExpensesLite } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { pct, pkr } from "@/lib/format";
import { fmtDateTime } from "@/lib/dates";
import { budgetHealth } from "@/lib/calc";
import { ActionButton, ActionForm } from "@/components/ActionForm";
import { AmountInput, Reveal } from "@/components/inputs";
import { DeleteButton } from "@/components/DeleteButton";
import { AlertIcon, ChevronDownIcon } from "@/components/icons";
import { Badge, btn, btnPrimary, Card, Field, HealthLabel, inputCls, PageHeader, Progress, StageStatusBadge, Stat, tableCls, td, tdR, th, thR } from "@/components/ui";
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
  const remaining = project.totalBudget - totalSpent;
  const overall = catBudgets.filter((b) => b.stageId === null);
  const perStage = catBudgets.filter((b) => b.stageId !== null);
  const totalHealth = budgetHealth(project.totalBudget, totalSpent);

  return (
    <div>
      <PageHeader title="Budgets and stages" subtitle="Set the total budget, split it into construction stages, and compare with actual spending." />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Total budget" value={pkr(project.totalBudget)} accent="info" />
        <Stat
          label="Spent so far"
          value={pkr(totalSpent)}
          sub={project.totalBudget ? `${pct(totalSpent, project.totalBudget)}% of total` : undefined}
          tone={totalHealth === "over" ? "bad" : totalHealth === "warn" ? "warn" : undefined}
          accent={totalHealth === "over" ? "bad" : totalHealth === "warn" ? "warn" : "good"}
        />
        <Stat label="Stage budgets sum" value={pkr(stageSum)} sub={project.totalBudget && diff !== 0 ? (diff > 0 ? `${pkr(diff)} unallocated` : `${pkr(-diff)} over total`) : "Matches total"} />
        <Stat
          label={remaining < 0 ? "Over budget" : "Remaining budget"}
          value={pkr(Math.abs(remaining))}
          tone={remaining < 0 ? "bad" : project.totalBudget > 0 ? "good" : undefined}
        />
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card title="Total project budget">
          <ActionForm action={setProjectBudget} reset={false} className="grid items-start gap-3 sm:grid-cols-[1fr_1fr_auto]" testId="total-budget-form">
            <Field label="Total budget">
              <AmountInput name="totalBudget" defaultValue={project.totalBudget || ""} required testId="total-budget" />
            </Field>
            <Field label="Reason for change (optional)">
              <input name="reason" className={inputCls} placeholder="e.g. Steel prices went up" />
            </Field>
            <div className="sm:pt-6">
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} data-testid="total-budget-save">
                Save
              </button>
            </div>
          </ActionForm>
          <div className="mt-4 space-y-2.5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-ink-2">Spent so far</span>
              <span className="flex items-center gap-2 font-medium num">
                {pkr(totalSpent)} ({pct(totalSpent, project.totalBudget)}%)
                {project.totalBudget || totalSpent ? <HealthLabel health={totalHealth} /> : null}
              </span>
            </div>
            <Progress value={totalSpent} max={project.totalBudget} health={totalHealth} label="Total budget used" />
            <div className="flex justify-between gap-2">
              <span className="text-ink-2">Sum of stage budgets</span>
              <span className="font-medium num">{pkr(stageSum)}</span>
            </div>
            {project.totalBudget > 0 && diff !== 0 ? (
              <p className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/15 px-3 py-2 text-warning-ink" data-testid="budget-mismatch">
                <AlertIcon size={16} className="mt-0.5 shrink-0" />
                <span>Stage budgets {diff > 0 ? `are ${pkr(diff)} less than` : `exceed`} the total budget{diff < 0 ? ` by ${pkr(-diff)}` : ""}.</span>
              </p>
            ) : null}
          </div>
        </Card>

        <Card title="Budget vs actual by stage" pad={false}>
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`} data-testid="bva-table">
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
                  const health = budgetHealth(s.budget, actual);
                  const usedPct = s.budget ? pct(actual, s.budget) : 0;
                  return (
                    <tr key={s.id}>
                      <td className={`${td} card-span`} data-label="Stage">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-medium text-ink">{label(s, u)}</span>
                          <StageStatusBadge status={s.status} />
                        </div>
                        {s.budget > 0 || actual > 0 ? (
                          <div className="mt-1.5 max-w-xs">
                            <Progress value={actual} max={s.budget} health={health} label={`${label(s, u)} budget used`} />
                          </div>
                        ) : null}
                      </td>
                      <td className={tdR} data-label="Budget">
                        {pkr(s.budget)}
                      </td>
                      <td className={tdR} data-label="Actual">
                        {pkr(actual)}
                      </td>
                      <td className={`${tdR} ${v < 0 ? "font-semibold text-critical-ink" : v > 0 && s.budget > 0 ? "text-good-ink" : ""}`} data-label="Variance">
                        {pkr(v)}
                      </td>
                      <td className={tdR} data-label="%">
                        {s.budget ? <Badge tone={health === "over" ? "bad" : health === "warn" ? "warn" : "good"}>{usedPct}%</Badge> : <span className="text-muted">—</span>}
                      </td>
                    </tr>
                  );
                })}
                {spentStage.get(null) ? (
                  <tr>
                    <td className={`${td} card-span text-ink-2`} data-label="Stage">
                      No stage
                    </td>
                    <td className={tdR} data-label="Budget">
                      <span className="text-muted">—</span>
                    </td>
                    <td className={tdR} data-label="Actual">
                      {pkr(spentStage.get(null) ?? 0)}
                    </td>
                    <td className={tdR} data-label="Variance">
                      <span className="text-muted">—</span>
                    </td>
                    <td className={tdR} data-label="%">
                      <span className="text-muted">—</span>
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card title="Stages" className="mb-5" testId="stages-card">
        <div className="space-y-3">
          {stages.map((s, i) => {
            const actual = spentStage.get(s.id) ?? 0;
            const health = budgetHealth(s.budget, actual);
            return (
              <div key={s.id} className="rounded-xl border border-line bg-surface-2/20 p-3.5 sm:p-4" data-testid={`stage-edit-${s.id}`}>
                <ActionForm action={saveStage} reset={false} className="grid items-end gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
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
                  <div className="flex items-end gap-2 sm:col-span-2">
                    <Field label="Reason" className="min-w-0 flex-1">
                      <input name="reason" placeholder="Reason" aria-label="Reason for budget change" className={inputCls} />
                    </Field>
                    <button type="submit" className={btn} data-testid={`stage-save-${s.id}`}>
                      Save
                    </button>
                  </div>
                </ActionForm>
                {s.budget > 0 || actual > 0 ? (
                  <div className="mt-3">
                    <Progress value={actual} max={s.budget} health={health} label={`${label(s, u)} progress`} />
                  </div>
                ) : null}
                <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-xs text-ink-2">
                  <span className="font-medium num">Spent {pkr(actual)}</span>
                  {s.budget > 0 ? <span className="text-muted num">of {pkr(s.budget)} ({pct(actual, s.budget)}%)</span> : null}
                  {s.budget || actual ? <HealthLabel health={health} /> : null}
                  <span className="ml-auto flex flex-wrap items-center gap-1">
                    {i > 0 ? (
                      <ActionButton action={moveStage} fields={{ id: s.id, dir: "up" }} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 hover:bg-surface-2">
                        <ChevronDownIcon size={14} className="rotate-180" /> Up
                      </ActionButton>
                    ) : null}
                    {i < stages.length - 1 ? (
                      <ActionButton action={moveStage} fields={{ id: s.id, dir: "down" }} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 hover:bg-surface-2">
                        <ChevronDownIcon size={14} /> Down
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
            <ActionForm action={saveStage} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
              <div>
                <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} data-testid="new-stage-save">
                  Add stage
                </button>
              </div>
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
              const health = b ? budgetHealth(b.amount, spent) : undefined;
              return (
                <ActionForm key={c.id} action={setCategoryBudget} reset={false} className="grid items-start gap-2.5 px-4 py-3 sm:grid-cols-[1fr_150px_auto]">
                  <input type="hidden" name="categoryId" value={c.id} />
                  <div className="min-w-0">
                    <div className="font-medium text-ink">{label(c, u)}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-2">
                      <span className="num">Spent {pkr(spent)}</span>
                      {b ? <HealthLabel health={health!} /> : null}
                    </div>
                    {b ? (
                      <div className="mt-1.5 max-w-[220px]">
                        <Progress value={spent} max={b.amount} health={health} label={`${label(c, u)} budget used`} />
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-start gap-2 sm:contents">
                    <div className="min-w-0 flex-1">
                      <AmountInput name="amount" defaultValue={b?.amount ?? ""} placeholder="No budget" testId={`cat-budget-${c.id}`} />
                    </div>
                    <button type="submit" className={btn} data-testid={`cat-budget-save-${c.id}`}>
                      Save
                    </button>
                  </div>
                </ActionForm>
              );
            })}
          </div>
        </Card>

        <Card title="Category budgets within a stage" testId="cat-stage-budgets">
          <ActionForm action={setCategoryBudget} className="mb-4 grid items-end gap-3 sm:grid-cols-[1fr_1fr_140px_auto]">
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
            <div>
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`}>
                Set
              </button>
            </div>
          </ActionForm>
          {perStage.length ? (
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
              <table className={`${tableCls} mobile-cards`}>
                <thead>
                  <tr>
                    <th className={th}>Category in stage</th>
                    <th className={thR}>Budget</th>
                    <th className={thR}>Spent</th>
                    <th className={th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {perStage.map((b) => {
                    const spent = spentCatStage.get(`${b.categoryId}:${b.stageId}`) ?? 0;
                    const health = budgetHealth(b.amount, spent);
                    return (
                      <tr key={b.id}>
                        <td className={`${td} card-span`} data-label="Category in stage">
                          <span className="font-medium">{label(b.category, u)}</span> <span className="text-muted">in</span> {b.stage ? label(b.stage, u) : ""}
                        </td>
                        <td className={tdR} data-label="Budget">
                          {pkr(b.amount)}
                        </td>
                        <td className={tdR} data-label="Spent">
                          {pkr(spent)}
                        </td>
                        <td className={`${td} card-span md:w-auto`} data-label="Status">
                          <HealthLabel health={health} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-ink-2">None set. Example: Materials in Grey Structure.</p>
          )}
        </Card>
      </div>

      <Card title="Budget revisions" pad={false} testId="revisions">
        {revisions.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`}>
              <thead>
                <tr>
                  <th className={th}>Budget</th>
                  <th className={th}>When</th>
                  <th className={thR}>From</th>
                  <th className={thR}>To</th>
                  <th className={thR}>Change</th>
                  <th className={th}>Reason</th>
                </tr>
              </thead>
              <tbody>
                {revisions.map((r) => (
                  <tr key={r.id}>
                    <td className={`${td} card-span font-medium`} data-label="Budget">
                      {r.label}
                    </td>
                    <td className={`${td} whitespace-nowrap`} data-label="When">
                      {fmtDateTime(r.createdAt)}
                    </td>
                    <td className={tdR} data-label="Change">
                      <Badge tone={r.newAmount > r.oldAmount ? "warn" : "good"}>
                        {r.newAmount > r.oldAmount ? "+" : ""}
                        {pkr(r.newAmount - r.oldAmount)}
                      </Badge>
                    </td>
                    <td className={tdR} data-label="From">
                      {pkr(r.oldAmount)}
                    </td>
                    <td className={tdR} data-label="To">
                      {pkr(r.newAmount)}
                    </td>
                    <td className={`${td} card-span`} data-label="Reason">
                      {r.reason || <span className="text-muted">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-4 text-sm text-ink-2">Every budget change will be listed here.</p>
        )}
      </Card>
    </div>
  );
}
