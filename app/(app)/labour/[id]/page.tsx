import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { label, parseLines } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { today } from "@/lib/dates";
import { LabourForm } from "@/components/LabourForm";
import { History } from "@/components/History";
import { Card, PageHeader } from "@/components/ui";

export default async function EditLabour({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const log = await prisma.labourLog.findUnique({ where: { id: Number(id) }, include: { expense: true } });
  if (!log) notFound();
  const [settings, stages] = await Promise.all([getSettings(), prisma.stage.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" } })]);
  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Edit labour log"
        actions={
          <Link href="/labour" className="text-ink-2 hover:underline">
            Back to labour
          </Link>
        }
      />
      <Card className="mb-5">
        <LabourForm
          stages={stages.map((s) => ({ id: s.id, name: label(s, settings.showUrdu) }))}
          methods={settings.paymentMethods}
          defaults={{ mistri: settings.defaultMistriRate, mazdoor: settings.defaultMazdoorRate }}
          today={today()}
          initial={{ id: log.id, dateFrom: log.dateFrom, dateTo: log.dateTo, stageId: log.stageId, note: log.note, paidBy: log.expense.paidBy, lines: parseLines(log.lines) }}
        />
      </Card>
      <History entity="labour" id={log.id} />
    </div>
  );
}
