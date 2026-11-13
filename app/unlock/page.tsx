import { redirect } from "next/navigation";
import { isPinEnabled, isUnlocked } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { unlock } from "@/lib/actions/settings";
import { btnPrimary, inputCls } from "@/components/ui";
import { isCloud } from "@/lib/cloud";

export const dynamic = "force-dynamic";

export default async function UnlockPage() {
  if (!(await isPinEnabled()) || (await isUnlocked())) redirect("/");
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-xs rounded-lg border border-line bg-surface p-6 shadow-sm">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted">Ghar Hisaab</div>
        <h1 className="mb-4 mt-1 text-xl font-semibold">{isCloud ? "Enter password" : "Enter PIN"}</h1>
        <ActionForm action={unlock} className="space-y-3" reset={false}>
          <input name="pin" type="password" inputMode={isCloud ? "text" : "numeric"} autoComplete="current-password" aria-label={isCloud ? "Access password" : "PIN"} autoFocus required placeholder={isCloud ? "Access password" : "PIN"} className={inputCls + " text-center text-lg"} data-testid="unlock-pin" />
          <button type="submit" className={btnPrimary + " w-full"} data-testid="unlock-submit">
            Unlock
          </button>
        </ActionForm>
      </div>
    </div>
  );
}
