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
  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Backup and restore"
        subtitle={s.lastBackupAt ? `Last backup ${fmtDateTime(s.lastBackupAt)}` : "No backup taken yet."}
        actions={
          <Link href="/settings" className="text-ink-2 hover:underline">
            Back to settings
          </Link>
        }
      />
      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card title="Back up now">
          <p className="mb-3 text-ink-2">Creates one zip with the database and every receipt photo.</p>
          <ActionForm action={backupNow} reset={false} className="space-y-3" testId="backup-form">
            {!isCloud ? <Field label="Save to folder" hint="Change the default folder in Settings, Preferences.">
              <input name="folder" defaultValue={folder} className={inputCls} data-testid="backup-folder" />
            </Field> : null}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={btnPrimary} data-testid="backup-now">
                {isCloud ? "Back up to cloud" : "Back up to folder"}
              </button>
              <a href="/api/backup/download" className={btn} data-testid="backup-download">
                Download backup zip
              </a>
            </div>
          </ActionForm>
        </Card>
        <Card title="Restore from a zip file">
          <p className="mb-3 text-ink-2">Replaces all current data. A safety backup of the current data is made first.</p>
          <ActionForm action={restoreUpload} className="space-y-3" testId="restore-upload">
            <input type="file" name="backup" accept=".zip,application/zip" required className="block w-full text-sm" data-testid="restore-file" />
            <Field label='Type RESTORE to confirm'>
              <input name="confirm" className={inputCls} autoComplete="off" data-testid="restore-confirm" />
            </Field>
            <button type="submit" className={btnDanger} data-testid="restore-submit">
              Restore
            </button>
          </ActionForm>
        </Card>
      </div>
      <Card title={isCloud ? "Cloud backups" : `Backups in ${folder}`} pad={false} testId="backup-list">
        {files.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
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
                  <td className={td + " font-mono text-xs"}>{f.name}</td>
                  <td className={td}>{fmtDateTime(f.mtime)}</td>
                  <td className={tdR}>{size(f.size)}</td>
                  <td className={td + " text-right"}>
                    <div className="flex flex-wrap items-start justify-end gap-2">
                      <a href={`/api/backup/download?file=${encodeURIComponent(f.name)}`} className="rounded px-2 py-1 text-xs text-accent-ink hover:bg-surface-2">
                        Download
                      </a>
                      <Reveal label="Restore">
                        <ActionForm action={restoreFromFolder} className="flex items-center gap-2">
                          <input type="hidden" name="name" value={f.name} />
                          <input name="confirm" placeholder="Type RESTORE" className={inputCls + " w-32"} aria-label="Type RESTORE to confirm" />
                          <button type="submit" className={btnDanger}>
                            Restore
                          </button>
                        </ActionForm>
                      </Reveal>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : (
          <p className="p-4 text-ink-2">No backups saved yet.</p>
        )}
      </Card>
    </div>
  );
}
