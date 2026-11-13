"use client";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult, ServerAction } from "@/lib/action";
import { prepareCloudUploads } from "./cloud-upload";

export function toast(message: string, tone: "ok" | "error" = "ok") {
  window.dispatchEvent(new CustomEvent("app-toast", { detail: { message, tone } }));
}

type Props = {
  action: ServerAction;
  children: ReactNode;
  className?: string;
  /** Reset the form fields after a successful save (default true). */
  reset?: boolean;
  /** Where Escape takes you. */
  cancelHref?: string;
  onDone?: (r: ActionResult) => void;
  testId?: string;
};

export function ActionForm({ action, children, className, reset = true, cancelHref, onDone, testId }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();

  // Handled as soon as the server replies, so it still works when the form
  // itself disappears from the refreshed page (for example a row that got paid).
  const handle = (r: ActionResult) => {
    if (!r.ok) {
      setError(r.error ?? "Something went wrong.");
      return;
    }
    setError(null);
    if (r.message) toast(r.message);
    if (reset && !r.redirect) ref.current?.reset();
    onDone?.(r);
    if (r.redirect) router.push(r.redirect);
    else router.refresh();
  };

  return (
    <form
      ref={ref}
      className="contents"
      data-testid={testId}
      onSubmit={(e) => {
        e.preventDefault();
        const sub = (e.nativeEvent as SubmitEvent).submitter;
        const fd = sub && sub.getAttribute("type") !== "button" ? new FormData(e.currentTarget, sub) : new FormData(e.currentTarget);
        startTransition(async () => {
          try {
            await prepareCloudUploads(fd);
            handle(await action(null, fd));
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not reach the app. Is it still running?");
          }
        });
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && cancelHref) {
          e.preventDefault();
          router.push(cancelHref);
        }
      }}
    >
      {/* Layout classes go on the fieldset so grids and spacing apply to the fields directly. */}
      <fieldset disabled={pending} className={`min-w-0 ${className ?? ""}`}>
        {children}
        {error ? (
          <p role="alert" className="col-span-full mt-2 w-full basis-full rounded-md bg-critical/10 px-3 py-2 text-sm text-critical-ink">
            {error}
          </p>
        ) : null}
      </fieldset>
    </form>
  );
}

/** A single button that runs an action with hidden fields. Optional inline confirm step. */
export function ActionButton({
  action,
  fields,
  children,
  className,
  confirm,
  testId,
}: {
  action: ServerAction;
  fields: Record<string, string | number>;
  children: ReactNode;
  className?: string;
  confirm?: string;
  testId?: string;
}) {
  const [ask, setAsk] = useState(false);
  const hidden = Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={String(v)} />);
  if (confirm && !ask) {
    return (
      <button type="button" className={className} onClick={() => setAsk(true)} data-testid={testId}>
        {children}
      </button>
    );
  }
  return (
    <ActionForm action={action} reset={false} className="inline-flex items-center gap-1" onDone={() => setAsk(false)}>
      {hidden}
      {confirm ? (
        <>
          <span className="text-xs text-ink-2">{confirm}</span>
          <button type="submit" className="rounded bg-critical px-2 py-0.5 text-xs font-medium text-white" data-testid={testId ? `${testId}-yes` : undefined}>
            Yes
          </button>
          <button type="button" className="rounded px-2 py-0.5 text-xs text-ink-2 hover:bg-surface-2" onClick={() => setAsk(false)}>
            No
          </button>
        </>
      ) : (
        <button type="submit" className={className} data-testid={testId}>
          {children}
        </button>
      )}
    </ActionForm>
  );
}

export function Toaster() {
  const [items, setItems] = useState<{ id: number; message: string; tone: string }[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail as { message: string; tone: string };
      const id = Date.now() + Math.random();
      setItems((xs) => [...xs, { id, ...d }]);
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 5000);
    };
    window.addEventListener("app-toast", on);
    return () => window.removeEventListener("app-toast", on);
  }, []);
  return (
    <div className="no-print pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-4 z-50 flex max-w-sm flex-col gap-2 break-words sm:left-auto" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto rounded-md px-4 py-2.5 text-sm text-white shadow-lg ${t.tone === "error" ? "bg-critical" : "bg-[#1f2937]"}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
