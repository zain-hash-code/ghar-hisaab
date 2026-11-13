import Link from "next/link";
import { getDashboard } from "@/lib/queries";
import { prisma } from "@/lib/db";
import { money, pct, pkr, qty } from "@/lib/format";
import { fmtDate, monthLabel } from "@/lib/dates";
import { Badge, btn, Card, Empty, HealthLabel, inputCls, linkCls, PageHeader, Progress, StageStatusBadge, Stat } from "@/components/ui";
import { CategoryBars, CumulativeChart, MonthlyChart } from "@/components/charts";
import { sp1, type SearchParams } from "@/lib/view";

export default async function Dashboard({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const stageParam = Number(sp1(sp, "stage")) || undefined;
  const d = await getDashboard({ from: sp1(sp, "from"), to: sp1(sp, "to"), stageId: stageParam });
  const stages = await prisma.stage.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" } });
  const s = d.settings.shortAmounts;
  const filtered = !!(d.filters.from || d.filters.to || d.filters.stageId);
  const a = d.attention;
  const progressPct = pct(d.progress.spent, d.progress.budget);
  const isEmpty = d.headline.given === 0 && d.headline.spent === 0 && !filtered;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={
          <>
            {d.project?.name}
            {d.project?.address ? `, ${d.project.address}` : ""}
            {d.currentStage ? (
              <>
                {" · "}Current stage: <strong data-testid="current-stage">{d.currentStage.name}</strong>
                {d.currentStage.days !== null ? `, day ${d.currentStage.days + 1}` : ""}
              </>
            ) : null}
          </>
        }
      />

      <form className="no-print mb-5 flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-3" method="get" data-testid="dash-filter">
        <label className="text-xs text-ink-2">
          From
          <input type="date" name="from" defaultValue={d.filters.from ?? ""} className={inputCls + " mt-1"} />
        </label>
        <label className="text-xs text-ink-2">
          To
          <input type="date" name="to" defaultValue={d.filters.to ?? ""} className={inputCls + " mt-1"} />
        </label>
        <label className="text-xs text-ink-2">
          Stage
          <select name="stage" defaultValue={d.filters.stageId ?? ""} className={inputCls + " mt-1 min-w-48"} data-testid="dash-stage">
            <option value="">All stages</option>
            {stages.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <button className={btn} type="submit">
          Apply
        </button>
        {filtered ? (
          <Link href="/" className="pb-1.5 text-ink-2 hover:underline">
            Clear filters
          </Link>
        ) : null}
        {filtered ? <span className="pb-1.5 text-xs text-muted">Cash with brother is the balance as of {fmtDate(d.asOf)} across all stages.</span> : null}
      </form>

      {isEmpty ? (
        <Card className="mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold">Welcome. Start in three steps.</div>
              <ol className="mt-1 list-decimal pl-5 text-ink-2">
                <li>
                  Set project details and dates in <Link className={linkCls} href="/settings">Settings</Link>.
                </li>
                <li>
                  Set the total budget and stage budgets in <Link className={linkCls} href="/budgets">Budgets and Stages</Link>.
                </li>
                <li>
                  Record money given to your brother in <Link className={linkCls} href="/funds?add=1">Funds</Link>, then add expenses.
                </li>
              </ol>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total given" value={money(d.headline.given, s)} sub={filtered ? "In selected dates" : "Handed to brother so far"} testId="stat-given" />
        <Stat label="Total spent" value={money(d.headline.spent, s)} sub="Includes udhaar purchases" testId="stat-spent" />
        <Stat
          label="Cash with brother"
          value={money(d.headline.cash, s)}
          tone={d.headline.cash < 0 ? "bad" : undefined}
          sub={d.headline.cash < 0 ? "Negative: more spent than given. Record a fund entry." : `Expected as of ${fmtDate(d.asOf)}`}
          testId="stat-cash"
        />
        <Stat label="Outstanding udhaar" value={money(d.headline.outstanding, s)} tone={d.headline.outstanding > 0 ? "warn" : undefined} sub={`${a.pendingCount} unpaid items`} testId="stat-outstanding" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <Card title={`Budget progress: ${d.progress.label}`} testId="budget-progress">
            {d.progress.budget > 0 ? (
              <>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xl font-semibold">{progressPct}% used</span>
                  <span className="text-ink-2 num">
                    {pkr(d.progress.spent)} of {pkr(d.progress.budget)} ·{" "}
                    {d.progress.budget - d.progress.spent >= 0 ? `${pkr(d.progress.budget - d.progress.spent)} left` : <span className="text-critical-ink">{pkr(d.progress.spent - d.progress.budget)} over</span>}
                  </span>
                </div>
                <Progress value={d.progress.spent} max={d.progress.budget} health={progressPct > 100 ? "over" : progressPct >= 80 ? "warn" : "ok"} label="Budget used" />
              </>
            ) : (
              <p className="text-ink-2">
                No budget set yet. <Link className={linkCls} href="/budgets">Set a budget</Link> to track progress.
              </p>
            )}
            {!d.filters.stageId ? (
              <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2" data-testid="projection">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted">Projected final cost by stages</div>
                  <div className="mt-0.5 text-lg font-semibold num">{pkr(d.projection.byStages)}</div>
                  <div className="text-xs text-ink-2">Actual for completed stages, budget or actual (whichever is higher) for the rest.</div>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted">Projected by spending rate</div>
                  {d.projection.burn ? (
                    <>
                      <div className="mt-0.5 text-lg font-semibold num">{pkr(d.projection.burn.projected)}</div>
                      <div className="text-xs text-ink-2">
                        About {pkr(d.projection.burn.monthlyRate)} a month, {d.projection.burn.monthsLeft.toFixed(1)} months to target date.
                      </div>
                    </>
                  ) : (
                    <div className="mt-0.5 text-xs text-ink-2">Set a start date and target completion in Settings to see this.</div>
                  )}
                </div>
              </div>
            ) : null}
          </Card>

          <Card title="Stages" pad={false} testId="stage-progress" actions={<Link href="/budgets" className={linkCls}>Edit budgets</Link>}>
            <ul className="divide-y divide-line">
              {d.stageRows.map((st) => (
                <li key={st.id} className={`px-4 py-3 ${d.currentStage?.id === st.id ? "bg-accent-soft/20" : ""}`} data-testid={`stage-row-${st.id}`}>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Link href={`/expenses?stage=${st.id}`} className="font-medium hover:underline">
                        {st.name}
                      </Link>
                      <StageStatusBadge status={st.status} />
                      {st.budget > 0 || st.spent > 0 ? <HealthLabel health={st.health} /> : null}
                    </div>
                    <div className="text-xs text-ink-2 num">
                      Spent {pkr(st.spent)}
                      {st.budget > 0 ? (
                        <>
                          {" "}
                          of {pkr(st.budget)} · {st.remaining >= 0 ? `${pkr(st.remaining)} left` : `${pkr(-st.remaining)} over`}
                        </>
                      ) : null}
                    </div>
                  </div>
                  <Progress value={st.spent} max={st.budget} health={st.health} label={`${st.name} budget used`} />
                </li>
              ))}
              {d.unstaged > 0 && !d.filters.stageId ? (
                <li className="px-4 py-3 text-ink-2">
                  Not tagged to a stage: <span className="num">{pkr(d.unstaged)}</span>
                </li>
              ) : null}
            </ul>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Spending by month">
              {d.monthly.some((m) => m.spent > 0) ? <MonthlyChart data={d.monthly.map((m) => ({ label: monthLabel(m.month), spent: m.spent }))} /> : <Empty>No spending yet.</Empty>}
            </Card>
            <Card title="Cumulative spend vs budget">
              {d.monthly.some((m) => m.cumulative > 0) ? (
                <CumulativeChart data={[{ label: "Start", ...d.cumulativeStart }, ...d.monthly.map((m) => ({ label: monthLabel(m.month), cumulative: m.cumulative, planned: m.planned }))]} />
              ) : (
                <Empty>No spending yet.</Empty>
              )}
              {!d.monthly.some((m) => m.planned !== null) && d.monthly.some((m) => m.cumulative > 0) ? (
                <p className="mt-2 text-xs text-muted">Add a budget, start date and target completion to see the planned line.</p>
              ) : null}
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Where the money goes">{d.categoryBreakdown.length ? <CategoryBars data={d.categoryBreakdown} /> : <Empty>No spending yet.</Empty>}</Card>
            <div className="space-y-5">
              <Card title="Top vendors by amount paid" pad={false}>
                {d.topVendors.length ? (
                  <ol className="divide-y divide-line">
                    {d.topVendors.map((v, i) => (
                      <li key={v.id} className="flex items-center justify-between px-4 py-2">
                        <Link href={`/vendors/${v.id}`} className="hover:underline">
                          <span className="mr-2 text-muted">{i + 1}.</span>
                          {v.name}
                        </Link>
                        <span className="num">{pkr(v.paid)}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <div className="p-4">
                    <Empty>No vendor payments yet.</Empty>
                  </div>
                )}
              </Card>
              <Card title="Top materials by cost" pad={false}>
                {d.topMaterials.length ? (
                  <ol className="divide-y divide-line" data-testid="top-materials">
                    {d.topMaterials.map((m) => (
                      <li key={m.name + m.unit} className="flex items-center justify-between gap-2 px-4 py-2">
                        <span>
                          {m.name}
                          {m.quantity > 0 ? (
                            <span className="text-ink-2">
                              , {qty(m.quantity)} {m.unit}
                            </span>
                          ) : null}
                        </span>
                        <span className="num">{money(m.amount, s)}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <div className="p-4">
                    <Empty>No material purchases yet.</Empty>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <Card title="Needs attention" testId="attention">
            <ul className="space-y-3">
              {a.reconNudge ? (
                <li className="rounded-md bg-warning/15 px-3 py-2" data-testid="nudge-recon">
                  <div className="font-medium text-warning-ink">! Time to reconcile</div>
                  <div className="text-ink-2">
                    {a.lastRecon ? `Last check was ${a.lastRecon.days} days ago.` : "You have never checked cash with your brother."}{" "}
                    <Link href="/reconcile" className={linkCls}>
                      Reconcile now
                    </Link>
                  </div>
                </li>
              ) : null}
              {a.lastRecon ? (
                <li className="text-ink-2" data-testid="last-recon">
                  Last reconciliation {fmtDate(a.lastRecon.date)}:{" "}
                  {a.lastRecon.gap === 0 ? (
                    <Badge tone="good">✓ Matched</Badge>
                  ) : a.lastRecon.adjusted === a.lastRecon.gap ? (
                    <Badge tone="info">Gap {pkr(a.lastRecon.gap)} adjusted</Badge>
                  ) : (
                    <Badge tone="bad">▲ Gap {pkr(a.lastRecon.gap)} unexplained</Badge>
                  )}
                </li>
              ) : null}
              {a.backupNudge ? (
                <li className="rounded-md bg-warning/15 px-3 py-2" data-testid="nudge-backup">
                  <div className="font-medium text-warning-ink">! Back up your data</div>
                  <div className="text-ink-2">
                    {a.backupDays === null ? "No backup taken yet." : `Last backup ${a.backupDays} days ago.`}{" "}
                    <Link href="/settings/backup" className={linkCls}>
                      Back up now
                    </Link>
                  </div>
                </li>
              ) : null}
              {a.overBudget.map((o) => (
                <li key={o.label} className="rounded-md bg-critical/10 px-3 py-2" data-testid="over-budget">
                  <div className="font-medium text-critical-ink">▲ Over budget: {o.label.replace(/^Stage: |^Category: /, "")}</div>
                  <div className="text-ink-2 num">
                    {pkr(o.spent)} spent of {pkr(o.budget)}, {pkr(o.spent - o.budget)} over
                  </div>
                </li>
              ))}
              {a.schedule.map((x) => (
                <li key={x.id} className={`rounded-md px-3 py-2 ${x.overdue ? "bg-critical/10" : "bg-surface-2"}`}>
                  <div className="font-medium">
                    {x.overdue ? "▲ Overdue installment" : "Installment due"}: {x.agreement.contractor.name}
                  </div>
                  <div className="text-ink-2">
                    <span className="num">{pkr(x.amount)}</span> on {fmtDate(x.dueDate)} ·{" "}
                    <Link href={`/agreements/${x.agreementId}`} className={linkCls}>
                      Open agreement
                    </Link>
                  </div>
                </li>
              ))}
              {a.stockIssues.map((m) => (
                <li key={m.id} className="rounded-md bg-surface-2 px-3 py-2">
                  <div className="font-medium">{m.flag === "negative" ? "▲ Stock below zero" : "! High stock on site"}: {m.name}</div>
                  <div className="text-ink-2">
                    {qty(m.onSite)} {m.unit} estimated on site.{" "}
                    <Link href="/materials" className={linkCls}>
                      Check materials
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4 border-t border-line pt-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-medium">
                  Pending payments {a.overdueCount ? <Badge tone="bad">{a.overdueCount} overdue</Badge> : null}
                </span>
                <Link href="/payments" className={linkCls}>
                  All {a.pendingCount}
                </Link>
              </div>
              {a.pending.length ? (
                <ul className="space-y-1.5" data-testid="pending-list">
                  {a.pending.map((p) => (
                    <li key={p.id} className="flex items-start justify-between gap-2">
                      <Link href={`/expenses/${p.id}`} className="min-w-0 hover:underline">
                        <div className="truncate">{p.payee}</div>
                        <div className="truncate text-xs text-muted">
                          {p.description} · {p.days} days
                        </div>
                      </Link>
                      <span className="num whitespace-nowrap">{pkr(p.remaining)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-2">Nothing owed. ✓</p>
              )}
            </div>
          </Card>

          <Card title="Recent activity" pad={false} actions={<Link href="/expenses/new" className={linkCls}>+ Expense</Link>} testId="recent">
            {d.recent.length ? (
              <ul className="divide-y divide-line">
                {d.recent.map((r) => (
                  <li key={`${r.kind}-${r.id}`}>
                    <Link href={r.kind === "fund" ? `/funds/${r.id}` : `/expenses/${r.id}`} className="flex items-start justify-between gap-2 px-4 py-2 hover:bg-surface-2">
                      <div className="min-w-0">
                        <div className="truncate">
                          {r.kind === "fund" ? <span className="mr-1 text-good-ink">↓</span> : null}
                          {r.title}
                        </div>
                        <div className="truncate text-xs text-muted">
                          {fmtDate(r.date)}
                          {r.sub ? ` · ${r.sub}` : ""}
                        </div>
                      </div>
                      <span className={`num whitespace-nowrap ${r.kind === "fund" ? "text-good-ink" : ""}`}>
                        {r.kind === "fund" ? "+" : ""}
                        {pkr(r.amount)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4">
                <Empty>No entries yet.</Empty>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

