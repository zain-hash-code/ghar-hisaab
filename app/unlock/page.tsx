import { redirect } from "next/navigation";
import { isPinEnabled, isUnlocked } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { unlock } from "@/lib/actions/settings";
import { btnPrimary, inputCls } from "@/components/ui";
import { HomeIcon, LockIcon } from "@/components/icons";
import { isCloud } from "@/lib/cloud";

export const dynamic = "force-dynamic";

export default async function UnlockPage() {
  if (!(await isPinEnabled()) || (await isUnlocked())) redirect("/");
  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-md sm:p-8">
        <div className="mb-5 flex items-center gap-3">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
            <HomeIcon size={20} />
            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-xs">
              <LockIcon size={11} />
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Ghar Hisaab</div>
            <h1 className="text-xl font-bold tracking-tight text-ink">{isCloud ? "Enter password" : "Enter PIN"}</h1>
          </div>
        </div>

        <p className="mb-5 text-sm text-ink-2">
          {isCloud ? "Unlock your construction ledger with your access password." : "Enter your PIN to view budgets, expenses, and receipts."}
        </p>

        <ActionForm action={unlock} className="space-y-4" reset={false}>
          <input
            name="pin"
            type="password"
            inputMode={isCloud ? "text" : "numeric"}
            autoComplete="current-password"
            aria-label={isCloud ? "Access password" : "PIN"}
            autoFocus
            required
            placeholder={isCloud ? "Access password" : "PIN"}
            className={inputCls + " py-2.5 text-center text-lg tracking-widest"}
            data-testid="unlock-pin"
          />
          <button type="submit" className={btnPrimary + " w-full py-2.5"} data-testid="unlock-submit">
            <LockIcon size={15} />
            <span>Unlock</span>
          </button>
        </ActionForm>
      </div>
    </div>
  );
}
