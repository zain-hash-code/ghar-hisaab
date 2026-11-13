"use client";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";

const intFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const rs = (n: number) => `Rs ${intFmt.format(Math.round(n))}`;
function axis(n: number) {
  const a = Math.abs(n);
  if (a >= 10_000_000) return `${Number((n / 10_000_000).toFixed(1))}Cr`;
  if (a >= 100_000) return `${Number((n / 100_000).toFixed(1))}L`;
  if (a >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}

const tick = { fill: "var(--muted)", fontSize: 11 };

function Tip({ active, payload, label }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-semibold text-ink">{label}</div>
      {payload.map((p) =>
        p.value === null || p.value === undefined ? null : (
          <div key={String(p.dataKey)} className="flex items-center gap-2 text-ink-2">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />
            <span>{p.name}</span>
            <span className="ml-auto font-medium text-ink num">{rs(Number(p.value))}</span>
          </div>
        ),
      )}
    </div>
  );
}

export function MonthlyChart({ data }: { data: { label: string; spent: number }[] }) {
  return (
    <div className="h-56" data-testid="chart-monthly">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: "var(--axis)" }} interval="preserveStartEnd" />
          <YAxis tickFormatter={axis} tick={tick} tickLine={false} axisLine={false} width={44} />
          <Tooltip content={(p) => <Tip {...(p as TooltipContentProps<number, string>)} />} cursor={{ fill: "var(--surface-2)" }} />
          <Bar dataKey="spent" name="Spent" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CumulativeChart({ data }: { data: { label: string; cumulative: number; planned: number | null }[] }) {
  const hasPlan = data.some((d) => d.planned !== null);
  return (
    <div className="h-56" data-testid="chart-cumulative">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: "var(--axis)" }} interval="preserveStartEnd" />
          <YAxis tickFormatter={axis} tick={tick} tickLine={false} axisLine={false} width={44} />
          <Tooltip content={(p) => <Tip {...(p as TooltipContentProps<number, string>)} />} />
          {hasPlan ? <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: "var(--ink-2)" }} /> : null}
          <Line type="monotone" dataKey="cumulative" name="Actual spend" stroke="var(--series-1)" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
          {hasPlan ? <Line type="linear" dataKey="planned" name="Planned budget" stroke="var(--series-2)" strokeWidth={2} strokeDasharray="5 4" dot={false} /> : null}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryBars({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <ul className="space-y-2.5" data-testid="chart-categories">
      {data.map((d) => {
        const p = total ? (d.value / total) * 100 : 0;
        return (
          <li key={d.name} title={`${d.name}: ${rs(d.value)} (${p.toFixed(1)}%)`}>
            <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm">
              <span className="truncate text-ink">{d.name}</span>
              <span className="num whitespace-nowrap text-ink-2">
                {rs(d.value)} <span className="text-muted">· {p.toFixed(0)}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full" style={{ width: `${p}%`, background: "var(--series-1)" }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
