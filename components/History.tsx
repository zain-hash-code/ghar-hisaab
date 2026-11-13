import { diffFields } from "@/lib/audit";
import { getAudit } from "@/lib/queries";
import { fmtDateTime } from "@/lib/dates";
import { Card } from "./ui";

function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "empty";
  if (typeof v === "number") return new Intl.NumberFormat("en-IN").format(v);
  return String(v);
}

const ACTION: Record<string, string> = { create: "Created", update: "Edited", delete: "Moved to Trash", restore: "Restored" };

export async function History({ entity, id }: { entity: string; id: number }) {
  const rows = await getAudit(entity, id);
  return (
    <Card title="Edit history" testId="history">
      {rows.length ? (
        <ol className="space-y-3 text-sm">
          {rows.map((r) => {
            const changes = r.action === "update" ? diffFields(r.before ? JSON.parse(r.before) : null, r.after ? JSON.parse(r.after) : null) : [];
            return (
              <li key={r.id}>
                <div>
                  <span className="font-medium">{ACTION[r.action] ?? r.action}</span> <span className="text-muted">{fmtDateTime(r.createdAt)}</span>
                </div>
                {changes.length ? (
                  <ul className="mt-1 space-y-0.5 text-ink-2">
                    {changes.map((c) => (
                      <li key={c.field}>
                        {c.field}: <span className="line-through">{show(c.from)}</span> to <span className="text-ink">{show(c.to)}</span>
                      </li>
                    ))}
                  </ul>
                ) : r.action === "update" ? (
                  <div className="text-muted">No field changes.</div>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-ink-2">No history recorded.</p>
      )}
    </Card>
  );
}
