import Link from "next/link";
import { getDashboard } from "@/lib/queries";
import { prisma } from "@/lib/db";
import { money, pct, pkr, qty } from "@/lib/format";
import { fmtDate, monthLabel } from "@/lib/dates";
import {
  AlertIcon,
  CheckIcon,
  ClockIcon,
  PackageIcon,
  PlusIcon,
  ReceiptListIcon,
  ScaleIcon,
  WalletIcon,
} from "@/components/icons";
import { Badge, btn, btnPrimary, Card, Empty, HealthLabel, inputCls, linkCls, PageHeader, Progress, StageStatusBadge, Stat } from "@/components/ui";
import { CategoryBars, CumulativeChart, MonthlyChart } from "@/components/charts";
import { sp1, type SearchParams } from "@/lib/view";

const kpiActionCls =
  "inline-flex items-center gap-1 rounded-md bg-surface-2/80 px-2.5 py-1 text-xs font-semibold text-accent-ink transition-colors hover:bg-accent-soft/70";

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
  const attentionAlertsCount =
    (a.reconNudge ? 1 : 0) +
    (a.backupNudge ? 1 : 0) +
    a.overBudget.length +
    a.schedule.length +
    a.stockIssues.length +
    a.overdueCount;

  return (
    <div className="min-w-0">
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
        actions={
          <>
            <Link href="/expenses/new" className={btnPrimary}>
              <PlusIcon size={15} /> Add expense
            </Link>
            <Link href="/reconcile" className={btn}>
              <ScaleIcon size={15} /> Reconcile cash
            </Link>
            <Link href="/funds?add=1" className={btn}>
              <WalletIcon size={15} /> Funds
            </Link>
          </>
        }
      />

      <form
        className="no-print mb-5 grid grid-cols-1 gap-3 rounded-xl border border-line bg-surface p-3 shadow-xs sm:flex sm:flex-wrap sm:items-end"
        method="get"
        data-testid="dash-filter"
      >
        <label className="block min-w-0 text-xs font-semibold text-ink-2 sm:w-auto">
          From
          <input type="date" name="from" defaultValue={d.filters.from ?? ""} className={inputCls + " mt-1 w-full sm:w-auto"} />
        </label>
        <label className="block min-w-0 text-xs font-semibold text-ink-2 sm:w-auto">
          To
          <input type="date" name="to" defaultValue={d.filters.to ?? ""} className={inputCls + " mt-1 w-full sm:w-auto"} />
        </label>
        <label className="block min-w-0 text-xs font-semibold text-ink-2 sm:w-auto">
          Stage
          <select name="stage" defaultValue={d.filters.stageId ?? ""} className={inputCls + " mt-1 w-full sm:min-w-48"} data-testid="dash-stage">
            <option value="">All stages</option>
            {stages.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-2.5">
          <button className={btn} type="submit">
            Apply
          </button>
          {filtered ? (
            <Link href="/" className="inline-flex items-center px-2 py-1 text-xs font-medium text-ink-2 hover:text-ink hover:underline">
              Clear filters
            </Link>
          ) : null}
        </div>
        {filtered ? (
          <span className="text-xs text-muted sm:pb-1.5">Cash with brother is the balance as of {fmtDate(d.asOf)} across all stages.</span>
        ) : null}
      </form>

      {isEmpty ? (
        <Card className="mb-5 border-accent/30 bg-accent-soft/15">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-base font-bold text-ink">Welcome. Start in three steps.</div>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-ink-2">
                <li>
                  Set project details and dates in{" "}
                  <Link className={linkCls} href="/settings">
                    Settings
                  </Link>
                  .
                </li>
                <li>
                  Set the total budget and stage budgets in{" "}
                  <Link className={linkCls} href="/budgets">
                    Budgets and Stages
                  </Link>
                  .
                </li>
                <li>
                  Record money given to your brother in{" "}
                  <Link className={linkCls} href="/funds?add=1">
                    Funds
                  </Link>
                  , then add expenses.
                </li>
              </ol>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/settings" className={btn}>
                Open Settings
              </Link>
              <Link href="/funds?add=1" className={btnPrimary}>
                <PlusIcon size={15} /> Record first fund
              </Link>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="mb-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Total given"
          value={money(d.headline.given, s)}
          sub={filtered ? "In selected dates" : "Handed to brother so far"}
          accent="info"
          action={
            <Link href="/funds?add=1" className={kpiActionCls}>
              + Give cash
            </Link>
          }
          testId="stat-given"
        />
        <Stat
          label="Total spent"
          value={money(d.headline.spent, s)}
          sub="Includes udhaar purchases"
          accent={d.progress.budget > 0 && d.progress.spent > d.progress.budget ? "bad" : undefined}
          action={
            <Link href="/expenses" className={kpiActionCls}>
              View expenses →
            </Link>
          }
          testId="stat-spent"
        />
        <Stat
          label="Cash with brother"
          value={money(d.headline.cash, s)}
          tone={d.headline.cash < 0 ? "bad" : undefined}
          accent={d.headline.cash < 0 ? "bad" : "good"}
          sub={d.headline.cash < 0 ? "Negative: more spent than given. Record a fund entry." : `Expected as of ${fmtDate(d.asOf)}`}
          action={
            <Link href="/reconcile" className={kpiActionCls}>
              Reconcile
            </Link>
          }
          testId="stat-cash"
        />
        <Stat
          label="Outstanding udhaar"
          value={money(d.headline.outstanding, s)}
          tone={d.headline.outstanding > 0 ? "warn" : undefined}
          accent={d.headline.outstanding > 0 ? "warn" : "good"}
          sub={`${a.pendingCount} unpaid items`}
          action={
            d.headline.outstanding > 0 ? (
              <Link href="/payments" className={kpiActionCls}>
                Pay udhaar →
              </Link>
            ) : undefined
          }
          testId="stat-outstanding"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <Card title={`Budget progress: ${d.progress.label}`} testId="budget-progress" actions={<Link href="/budgets" className={linkCls}>Manage budgets</Link>}>
            {d.progress.budget > 0 ? (
              <>
                <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-bold text-ink num">{progressPct}% used</span>
                    <HealthLabel health={progressPct > 100 ? "over" : progressPct >= 80 ? "warn" : "ok"} />
                  </div>
                  <span className="text-sm text-ink-2 num">
                    {pkr(d.progress.spent)} of {pkr(d.progress.budget)} ·{" "}
                    {d.progress.budget - d.progress.spent >= 0 ? (
                      `${pkr(d.progress.budget - d.progress.spent)} left`
                    ) : (
                      <span className="font-semibold text-critical-ink">{pkr(d.progress.spent - d.progress.budget)} over</span>
                    )}
                  </span>
                </div>
                <Progress value={d.progress.spent} max={d.progress.budget} health={progressPct > 100 ? "over" : progressPct >= 80 ? "warn" : "ok"} label="Budget used" />
              </>
            ) : (
              <p className="text-sm text-ink-2">
                No budget set yet.{" "}
                <Link className={linkCls} href="/budgets">
                  Set a budget
                </Link>{" "}
                to track progress.
              </p>
            )}
            {!d.filters.stageId ? (
              <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2" data-testid="projection">
                <div className="rounded-lg bg-surface-2/50 p-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Projected final cost by stages</div>
                  <div className="mt-1 text-lg font-bold text-ink num">{pkr(d.projection.byStages)}</div>
                  <div className="mt-0.5 text-xs text-ink-2">Actual for completed stages, budget or actual (whichever is higher) for the rest.</div>
                </div>
                <div className="rounded-lg bg-surface-2/50 p-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Projected by spending rate</div>
                  {d.projection.burn ? (
                    <>
                      <div className="mt-1 text-lg font-bold text-ink num">{pkr(d.projection.burn.projected)}</div>
                      <div className="mt-0.5 text-xs text-ink-2">
                        About {pkr(d.projection.burn.monthlyRate)} a month, {d.projection.burn.monthsLeft.toFixed(1)} months to target date.
                      </div>
                    </>
                  ) : (
                    <div className="mt-1 text-xs text-ink-2">Set a start date and target completion in Settings to see this.</div>
                  )}
                </div>
              </div>
            ) : null}
          </Card>

          <Card title="Stages" pad={false} testId="stage-progress" actions={<Link href="/budgets" className={linkCls}>Edit budgets</Link>}>
            <ul className="divide-y divide-line">
              {d.stageRows.map((st) => {
                const isCurrent = d.currentStage?.id === st.id;
                return (
                  <li
                    key={st.id}
                    className={`px-4 py-3.5 transition-colors hover:bg-surface-2/40 ${isCurrent ? "border-l-4 border-l-accent bg-accent-soft/20" : ""}`}
                    data-testid={`stage-row-${st.id}`}
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/expenses?stage=${st.id}`} className="font-semibold text-ink hover:text-accent-ink hover:underline">
                          {st.name}
                        </Link>
                        <StageStatusBadge status={st.status} />
                        {st.budget > 0 || st.spent > 0 ? <HealthLabel health={st.health} /> : null}
                      </div>
                      <div className="text-xs text-ink-2 num">
                        Spent <strong className="font-semibold text-ink">{pkr(st.spent)}</strong>
                        {st.budget > 0 ? (
                          <>
                            {" "}
                            of {pkr(st.budget)} ·{" "}
                            {st.remaining >= 0 ? (
                              `${pkr(st.remaining)} left`
                            ) : (
                              <span className="font-semibold text-critical-ink">{pkr(-st.remaining)} over</span>
                            )}
                          </>
                        ) : null}
                      </div>
                    </div>
                    <Progress value={st.spent} max={st.budget} health={st.health} label={`${st.name} budget used`} />
                  </li>
                );
              })}
              {d.unstaged > 0 && !d.filters.stageId ? (
                <li className="flex items-center justify-between px-4 py-3 text-sm text-ink-2">
                  <span>Not tagged to a stage</span>
                  <span className="font-medium text-ink num">{pkr(d.unstaged)}</span>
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
            <div className="min-w-0 space-y-5">
              <Card title="Top vendors by amount paid" pad={false} actions={<Link href="/vendors" className={linkCls}>All vendors</Link>}>
                {d.topVendors.length ? (
                  <ol className="divide-y divide-line">
                    {d.topVendors.map((v, i) => (
                      <li key={v.id} className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-surface-2/40">
                        <Link href={`/vendors/${v.id}`} className="flex min-w-0 items-center gap-2.5 font-medium text-ink hover:text-accent-ink hover:underline">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-bold text-muted num">
                            {i + 1}
                          </span>
                          <span className="truncate">{v.name}</span>
                        </Link>
                        <span className="shrink-0 font-semibold text-ink num">{pkr(v.paid)}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <div className="p-4">
                    <Empty>No vendor payments yet.</Empty>
                  </div>
                )}
              </Card>
              <Card title="Top materials by cost" pad={false} actions={<Link href="/materials" className={linkCls}>Materials</Link>}>
                {d.topMaterials.length ? (
                  <ol className="divide-y divide-line" data-testid="top-materials">
                    {d.topMaterials.map((m, i) => (
                      <li key={m.name + m.unit} className="flex items-center justify-between gap-2 px-4 py-2.5">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-bold text-muted num">
                            {i + 1}
                          </span>
                          <span className="truncate text-ink">
                            {m.name}
                            {m.quantity > 0 ? (
                              <span className="text-ink-2">
                                , {qty(m.quantity)} {m.unit}
                              </span>
                            ) : null}
                          </span>
                        </span>
                        <span className="shrink-0 font-semibold text-ink num">{money(m.amount, s)}</span>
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

        <div className="min-w-0 space-y-5">
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <span>Needs attention</span>
                {attentionAlertsCount > 0 ? <Badge tone="warn">{attentionAlertsCount}</Badge> : null}
              </span>
            }
            testId="attention"
          >
            <ul className="space-y-2.5">
              {a.reconNudge ? (
                <li className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/10 p-3" data-testid="nudge-recon">
                  <AlertIcon size={16} className="mt-0.5 shrink-0 text-warning-ink" />
                  <div className="min-w-0 text-sm">
                    <div className="font-semibold text-warning-ink">Time to reconcile</div>
                    <div className="mt-0.5 text-xs text-ink-2">
                      {a.lastRecon ? `Last check was ${a.lastRecon.days} days ago.` : "You have never checked cash with your brother."}{" "}
                      <Link href="/reconcile" className={linkCls}>
                        Reconcile now
                      </Link>
                    </div>
                  </div>
                </li>
              ) : null}
              {a.lastRecon ? (
                <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-2/40 px-3 py-2 text-xs text-ink-2" data-testid="last-recon">
                  <span>Last reconciliation {fmtDate(a.lastRecon.date)}</span>
                  {a.lastRecon.gap === 0 ? (
                    <Badge tone="good">
                      <CheckIcon size={12} /> Matched
                    </Badge>
                  ) : a.lastRecon.adjusted === a.lastRecon.gap ? (
                    <Badge tone="info">Gap {pkr(a.lastRecon.gap)} adjusted</Badge>
                  ) : (
                    <Badge tone="bad">
                      <AlertIcon size={12} /> Gap {pkr(a.lastRecon.gap)} unexplained
                    </Badge>
                  )}
                </li>
              ) : null}
              {a.backupNudge ? (
                <li className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/10 p-3" data-testid="nudge-backup">
                  <AlertIcon size={16} className="mt-0.5 shrink-0 text-warning-ink" />
                  <div className="min-w-0 text-sm">
                    <div className="font-semibold text-warning-ink">Back up your data</div>
                    <div className="mt-0.5 text-xs text-ink-2">
                      {a.backupDays === null ? "No backup taken yet." : `Last backup ${a.backupDays} days ago.`}{" "}
                      <Link href="/settings/backup" className={linkCls}>
                        Back up now
                      </Link>
                    </div>
                  </div>
                </li>
              ) : null}
              {a.overBudget.map((o) => (
                <li key={o.label} className="flex items-start gap-2.5 rounded-lg border border-critical/25 bg-critical/10 p-3" data-testid="over-budget">
                  <AlertIcon size={16} className="mt-0.5 shrink-0 text-critical-ink" />
                  <div className="min-w-0 text-sm">
                    <div className="font-semibold text-critical-ink">Over budget: {o.label.replace(/^Stage: |^Category: /, "")}</div>
                    <div className="mt-0.5 text-xs text-ink-2 num">
                      {pkr(o.spent)} spent of {pkr(o.budget)}, {pkr(o.spent - o.budget)} over
                    </div>
                  </div>
                </li>
              ))}
              {a.schedule.map((x) => (
                <li
                  key={x.id}
                  className={`flex items-start gap-2.5 rounded-lg border p-3 ${x.overdue ? "border-critical/25 bg-critical/10" : "border-line bg-surface-2/60"}`}
                >
                  {x.overdue ? <AlertIcon size={16} className="mt-0.5 shrink-0 text-critical-ink" /> : <ClockIcon size={16} className="mt-0.5 shrink-0 text-ink-2" />}
                  <div className="min-w-0 text-sm">
                    <div className={`font-semibold ${x.overdue ? "text-critical-ink" : "text-ink"}`}>
                      {x.overdue ? "Overdue installment" : "Installment due"}: {x.agreement.contractor.name}
                    </div>
                    <div className="mt-0.5 text-xs text-ink-2">
                      <span className="num">{pkr(x.amount)}</span> on {fmtDate(x.dueDate)} ·{" "}
                      <Link href={`/agreements/${x.agreementId}`} className={linkCls}>
                        Open agreement
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
              {a.stockIssues.map((m) => (
                <li
                  key={m.id}
                  className={`flex items-start gap-2.5 rounded-lg border p-3 ${m.flag === "negative" ? "border-critical/25 bg-critical/10" : "border-warning/30 bg-warning/10"}`}
                >
                  <PackageIcon size={16} className={`mt-0.5 shrink-0 ${m.flag === "negative" ? "text-critical-ink" : "text-warning-ink"}`} />
                  <div className="min-w-0 text-sm">
                    <div className={`font-semibold ${m.flag === "negative" ? "text-critical-ink" : "text-warning-ink"}`}>
                      {m.flag === "negative" ? "Stock below zero" : "High stock on site"}: {m.name}
                    </div>
                    <div className="mt-0.5 text-xs text-ink-2">
                      {qty(m.onSite)} {m.unit} estimated on site.{" "}
                      <Link href="/materials" className={linkCls}>
                        Check materials
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4 border-t border-line pt-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span>Pending payments</span>
                  {a.overdueCount ? <Badge tone="bad">{a.overdueCount} overdue</Badge> : null}
                </span>
                <Link href="/payments" className={linkCls + " text-xs"}>
                  All {a.pendingCount}
                </Link>
              </div>
              {a.pending.length ? (
                <ul className="divide-y divide-line/60" data-testid="pending-list">
                  {a.pending.map((p) => (
                    <li key={p.id} className="flex items-start justify-between gap-2 py-2 first:pt-0 last:pb-0">
                      <Link href={`/expenses/${p.id}`} className="min-w-0 hover:text-accent-ink hover:underline">
                        <div className="truncate font-medium text-ink">{p.payee}</div>
                        <div className="truncate text-xs text-muted">
                          {p.description} · {p.days} days
                        </div>
                      </Link>
                      <span className="shrink-0 font-semibold text-ink num whitespace-nowrap">{pkr(p.remaining)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="inline-flex items-center gap-1.5 text-sm text-good-ink">
                  <CheckIcon size={15} />
                  <span>Nothing owed.</span>
                </p>
              )}
            </div>
          </Card>

          <Card
            title="Recent activity"
            pad={false}
            actions={
              <Link href="/expenses/new" className={linkCls}>
                + Expense
              </Link>
            }
            testId="recent"
          >
            {d.recent.length ? (
              <ul className="divide-y divide-line">
                {d.recent.map((r) => (
                  <li key={`${r.kind}-${r.id}`}>
                    <Link href={r.kind === "fund" ? `/funds/${r.id}` : `/expenses/${r.id}`} className="flex items-start justify-between gap-3 px-4 py-2.5 hover:bg-surface-2/60">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                            r.kind === "fund" ? "bg-good/15 text-good-ink" : "bg-surface-2 text-ink-2"
                          }`}
                        >
                          {r.kind === "fund" ? <WalletIcon size={13} /> : <ReceiptListIcon size={13} />}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-ink">{r.title}</div>
                          <div className="truncate text-xs text-muted">
                            {fmtDate(r.date)}
                            {r.sub ? ` · ${r.sub}` : ""}
                          </div>
                        </div>
                      </div>
                      <span className={`shrink-0 font-semibold num whitespace-nowrap ${r.kind === "fund" ? "text-good-ink" : "text-ink"}`}>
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

