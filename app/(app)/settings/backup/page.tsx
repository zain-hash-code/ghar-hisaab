import Link from "next/link";
import { isCloud } from "@/lib/cloud";
import { listBackups } from "@/lib/backup";
import { getSettings } from "@/lib/settings";
import { fmtDateTime } from "@/lib/dates";
import { ActionForm } from "@/components/ActionForm";
import { Reveal } from "@/components/inputs";
import { btn, btnDanger, btnPrimary, Card, Field, inputCls, PageHeader, tableCls, td, tdR, th, thR } from "@/components/ui";
import { backupNow, restoreFromFolder, restoreUpload } from "@/lib/actions/backup";

function size(n: number) {
  if (n > 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

export default async function BackupPage() {
  const [{ folder, files }, s] = await Promise.all([listBackups(), getSettings()]);
  const tabCls = (active: boolean) =>
    `inline-flex items-center rounded-lg px-3 py-2 text-sm transition-colors sm:rounded-b-none sm:rounded-t-lg sm:border-b-2 ${
      active
        ? "bg-accent-soft/75 font-semibold text-accent-ink sm:border-accent sm:bg-transparent"
        : "text-ink-2 hover:bg-surface-2 hover:text-ink sm:border-transparent"
    }`;

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Backup and restore"
        subtitle={s.lastBackupAt ? `Last backup ${fmtDateTime(s.lastBackupAt)}` : "No backup taken yet."}
      />
      <nav aria-label="Settings sections" className="no-print mb-5 flex flex-wrap gap-1.5 border-b border-line pb-2 sm:gap-1 sm:pb-0">
        <Link href="/settings" className={tabCls(false)}>
          General
        </Link>
        <Link href="/settings/categories" className={tabCls(false)}>
          Categories
        </Link>
        <Link href="/settings/backup" className={tabCls(true)} aria-current="page" data-testid="goto-backup">
          Backup and restore
        </Link>
        <Link href="/settings/trash" className={tabCls(false)} data-testid="goto-trash">
          Trash
        </Link>
      </nav>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card title="Back up now">
          <p className="mb-3 text-sm text-ink-2">Creates one zip with the database and every receipt photo.</p>
          <ActionForm action={backupNow} reset={false} className="space-y-3" testId="backup-form">
            {!isCloud ? (
              <Field label="Save to folder" hint="Change the default folder in Settings, Preferences.">
                <input name="folder" defaultValue={folder} className={inputCls} data-testid="backup-folder" />
              </Field>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} data-testid="backup-now">
                {isCloud ? "Back up to cloud" : "Back up to folder"}
              </button>
              <a href="/api/backup/download" className={`${btn} w-full sm:w-auto`} data-testid="backup-download">
                Download backup zip
              </a>
            </div>
          </ActionForm>
        </Card>
        <Card title="Restore from a zip file">
          <p className="mb-3 text-sm text-ink-2">Replaces all current data. A safety backup of the current data is made first.</p>
          <ActionForm action={restoreUpload} className="space-y-3" testId="restore-upload">
            <input
              type="file"
              name="backup"
              accept=".zip,application/zip"
              required
              className="block w-full text-ink-2 md:text-sm file:mr-3 file:rounded-lg file:border file:border-line file:bg-surface-2 file:px-3 file:py-2 file:text-sm file:font-medium file:text-ink"
              data-testid="restore-file"
            />
            <Field label="Type RESTORE to confirm">
              <input name="confirm" className={inputCls} autoComplete="off" data-testid="restore-confirm" />
            </Field>
            <button type="submit" className={`${btnDanger} w-full sm:w-auto`} data-testid="restore-submit">
              Restore
            </button>
          </ActionForm>
        </Card>
      </div>
      <Card title={isCloud ? "Cloud backups" : `Backups in ${folder}`} pad={false} testId="backup-list">
        {files.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`}>
              <thead>
                <tr>
                  <th className={th}>File</th>
                  <th className={th}>Created</th>
                  <th className={thR}>Size</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.name}>
                    <td className={`${td} card-span break-all font-mono text-xs`} data-label="File">
                      {f.name}
                    </td>
                    <td className={td} data-label="Created">
                      {fmtDateTime(f.mtime)}
                    </td>
                    <td className={tdR} data-label="Size">
                      {size(f.size)}
                    </td>
                    <td className={`${td} card-span md:text-right`} data-label="Actions">
                      <div className="flex flex-wrap items-start gap-2 md:justify-end">
                        <a href={`/api/backup/download?file=${encodeURIComponent(f.name)}`} className="inline-flex items-center rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-accent-ink hover:bg-surface-2 md:border-0">
                          Download
                        </a>
                        <Reveal label="Restore">
                          <ActionForm action={restoreFromFolder} className="flex flex-wrap items-center gap-2">
                            <input type="hidden" name="name" value={f.name} />
                            <input name="confirm" placeholder="Type RESTORE" className={`${inputCls} w-full sm:w-32`} aria-label="Type RESTORE to confirm" />
                            <button type="submit" className={`${btnDanger} w-full sm:w-auto`}>
                              Restore
                            </button>
                          </ActionForm>
                        </Reveal>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-4 text-sm text-ink-2">No backups saved yet.</p>
        )}
      </Card>
    </div>
  );
}
