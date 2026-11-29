import Link from "next/link";
import { isCloud } from "@/lib/cloud";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { DATA_DIR } from "@/lib/paths";
import { ActionForm } from "@/components/ActionForm";
import { AmountInput } from "@/components/inputs";
import { LockIcon } from "@/components/icons";
import { btn, btnPrimary, Card, Field, inputCls, PageHeader } from "@/components/ui";
import { clearPin, saveLists, savePreferences, saveProject, setPin } from "@/lib/actions/settings";

export default async function SettingsPage() {
  const [project, s, trashCount] = await Promise.all([
    prisma.project.findUniqueOrThrow({ where: { id: 1 } }),
    getSettings(),
    Promise.all([
      prisma.fund.count({ where: { deletedAt: { not: null } } }),
      prisma.expense.count({ where: { deletedAt: { not: null } } }),
      prisma.payment.count({ where: { deletedAt: { not: null } } }),
    ]).then((xs) => xs.reduce((a, b) => a + b, 0)),
  ]);

  const tabCls = (active: boolean) =>
    `inline-flex items-center rounded-lg px-3 py-2 text-sm transition-colors sm:rounded-b-none sm:rounded-t-lg sm:border-b-2 ${
      active
        ? "bg-accent-soft/75 font-semibold text-accent-ink sm:border-accent sm:bg-transparent"
        : "text-ink-2 hover:bg-surface-2 hover:text-ink sm:border-transparent"
    }`;

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle={isCloud ? "Records and receipts are stored privately in the cloud." : `All data is stored on this laptop in ${DATA_DIR}`}
      />
      <nav aria-label="Settings sections" className="no-print mb-5 flex flex-wrap gap-1.5 border-b border-line pb-2 sm:gap-1 sm:pb-0">
        <Link href="/settings" className={tabCls(true)} aria-current="page">
          General
        </Link>
        <Link href="/settings/categories" className={tabCls(false)}>
          Categories
        </Link>
        <Link href="/settings/backup" className={tabCls(false)} data-testid="goto-backup">
          Backup and restore
        </Link>
        <Link href="/settings/trash" className={tabCls(false)} data-testid="goto-trash">
          Trash{trashCount ? ` (${trashCount}+)` : ""}
        </Link>
      </nav>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Project details">
          <ActionForm action={saveProject} reset={false} className="grid gap-3 sm:grid-cols-2" testId="project-form">
            <Field label="Project name" className="sm:col-span-2">
              <input name="name" defaultValue={project.name} required className={inputCls} data-testid="project-name" />
            </Field>
            <Field label="Address" className="sm:col-span-2">
              <input name="address" defaultValue={project.address} className={inputCls} />
            </Field>
            <Field label="Plot size">
              <input name="plotSize" defaultValue={project.plotSize} className={inputCls} placeholder="e.g. 10 marla" />
            </Field>
            <Field label="Covered area">
              <input name="coveredArea" defaultValue={project.coveredArea} className={inputCls} placeholder="e.g. 2,250 sq ft" />
            </Field>
            <Field label="Start date">
              <input type="date" name="startDate" defaultValue={project.startDate ?? ""} className={inputCls} data-testid="project-start" />
            </Field>
            <Field label="Target completion">
              <input type="date" name="targetEndDate" defaultValue={project.targetEndDate ?? ""} className={inputCls} data-testid="project-end" />
            </Field>
            <div className="sm:col-span-2">
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} data-testid="project-save">
                Save
              </button>
            </div>
          </ActionForm>
          <p className="mt-3 text-xs text-muted">
            The total budget is set on the{" "}
            <Link href="/budgets" className="text-accent-ink hover:underline">
              Budgets
            </Link>{" "}
            page.
          </p>
        </Card>

        <Card title="Preferences">
          <ActionForm action={savePreferences} reset={false} className="grid gap-3 sm:grid-cols-2" testId="prefs-form">
            <Field label="Remind to reconcile after (days)">
              <input name="reconReminderDays" type="number" min={1} defaultValue={s.reconReminderDays} className={`${inputCls} num`} />
            </Field>
            <Field label="Remind to back up after (days)">
              <input name="backupReminderDays" type="number" min={1} defaultValue={s.backupReminderDays} className={`${inputCls} num`} />
            </Field>
            <Field label="Default mistri daily rate">
              <AmountInput name="defaultMistriRate" defaultValue={s.defaultMistriRate} />
            </Field>
            <Field label="Default mazdoor daily rate">
              <AmountInput name="defaultMazdoorRate" defaultValue={s.defaultMazdoorRate} />
            </Field>
            {!isCloud ? (
              <>
                <Field label="Backup folder" className="sm:col-span-2" hint="For example an external drive like E:\GharBackups. Leave empty for the default.">
                  <input name="backupFolder" defaultValue={s.backupFolder} className={inputCls} />
                </Field>
                <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
                  <input type="checkbox" name="autoBackupOnStart" defaultChecked={s.autoBackupOnStart} className="shrink-0" />
                  <span>Back up automatically every time the app starts</span>
                </label>
              </>
            ) : null}
            <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
              <input type="checkbox" name="shortAmounts" defaultChecked={s.shortAmounts} className="shrink-0" />
              <span>Show dashboard totals in lakh and crore (Rs 12.5 Lakh)</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
              <input type="checkbox" name="showUrdu" defaultChecked={s.showUrdu} className="shrink-0" />
              <span>Show Roman Urdu names next to categories and stages</span>
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} data-testid="prefs-save">
                Save
              </button>
            </div>
          </ActionForm>
        </Card>

        <Card title="Units and payment methods">
          <ActionForm action={saveLists} reset={false} className="grid gap-3 sm:grid-cols-2">
            <Field label="Units (one per line)">
              <textarea name="units" rows={8} defaultValue={s.units.join("\n")} className={inputCls} />
            </Field>
            <Field label="Payment methods (one per line)">
              <textarea name="paymentMethods" rows={8} defaultValue={s.paymentMethods.join("\n")} className={inputCls} data-testid="methods" />
            </Field>
            <div className="sm:col-span-2">
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`}>
                Save lists
              </button>
            </div>
          </ActionForm>
        </Card>

        {isCloud ? (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <LockIcon size={16} className="text-muted" />
                Access password
              </span>
            }
          >
            <p className="text-sm text-ink-2">Cloud access is protected by your deployment password. Contact the owner to change it.</p>
          </Card>
        ) : (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <LockIcon size={16} className="text-muted" />
                PIN lock
              </span>
            }
          >
            <p className="mb-3 text-sm text-ink-2">{s.pinHash ? "A PIN is set. The app asks for it each time the browser is reopened." : "Optional. Ask for a PIN before showing any data."}</p>
            <ActionForm action={setPin} className="grid gap-3 sm:grid-cols-3" testId="pin-form">
              {s.pinHash ? (
                <Field label="Current PIN">
                  <input name="current" type="password" inputMode="numeric" className={inputCls} />
                </Field>
              ) : null}
              <Field label={s.pinHash ? "New PIN" : "PIN (4 to 8 digits)"}>
                <input name="pin" type="password" inputMode="numeric" required className={inputCls} data-testid="pin-new" />
              </Field>
              <Field label="Repeat PIN">
                <input name="confirm" type="password" inputMode="numeric" required className={inputCls} data-testid="pin-confirm" />
              </Field>
              <div className="sm:col-span-3">
                <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} data-testid="pin-save">
                  {s.pinHash ? "Change PIN" : "Set PIN"}
                </button>
              </div>
            </ActionForm>
            {s.pinHash ? (
              <ActionForm action={clearPin} className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-4">
                <Field label="Current PIN" className="min-w-0 flex-1">
                  <input name="current" type="password" inputMode="numeric" className={inputCls} data-testid="pin-clear-current" />
                </Field>
                <button type="submit" className={`${btn} w-full sm:w-auto`} data-testid="pin-clear">
                  Remove PIN
                </button>
              </ActionForm>
            ) : null}
          </Card>
        )}
      </div>
    </div>
  );
}
