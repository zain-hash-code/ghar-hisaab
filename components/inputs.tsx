"use client";
import { useEffect, useRef, useState } from "react";
import { parseAmount, pkr } from "@/lib/format";
import { inputCls } from "./ui";

/** Text input that accepts "1,25,000", "12.5 lakh", "50k" and shows the parsed value. */
export function AmountInput({
  name,
  defaultValue,
  value,
  onChange,
  placeholder = "e.g. 125000 or 12.5 lakh",
  required,
  id,
  testId,
  ariaLabel,
}: {
  name: string;
  defaultValue?: string | number | null;
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  id?: string;
  testId?: string;
  ariaLabel?: string;
}) {
  const initial = defaultValue === null || defaultValue === undefined ? "" : String(defaultValue);
  const [inner, setInner] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form || value !== undefined) return;
    const onReset = () => setInner(initial);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [initial, value]);
  const v = value ?? inner;
  const parsed = parseAmount(v);
  const showHint = v.trim() !== "" && (parsed === null || !/^\d+$/.test(v.trim()) || parsed >= 100000);
  return (
    <div>
      <input
        ref={ref}
        id={id}
        name={name}
        aria-label={ariaLabel}
        inputMode="decimal"
        autoComplete="off"
        required={required}
        value={v}
        placeholder={placeholder}
        className={inputCls + " num"}
        data-testid={testId}
        onChange={(e) => {
          setInner(e.target.value);
          onChange?.(e.target.value);
        }}
      />
      {showHint ? <span className={`mt-1 block text-xs ${parsed === null ? "text-critical-ink" : "text-muted"}`}>{parsed === null ? "Not a valid amount" : `= ${pkr(parsed)}`}</span> : null}
    </div>
  );
}

/** File input for receipt photos. Paste an image anywhere on the page to add it. */
export function ReceiptInput({ name = "receipts", testId }: { name?: string; testId?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<{ name: string; url: string | null }[]>([]);

  const refresh = () => {
    const files = Array.from(ref.current?.files ?? []);
    setPreviews((old) => {
      old.forEach((p) => p.url && URL.revokeObjectURL(p.url));
      return files.map((f) => ({ name: f.name, url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null }));
    });
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/") || f.type === "application/pdf");
      if (!items.length || !ref.current) return;
      e.preventDefault();
      const dt = new DataTransfer();
      Array.from(ref.current.files ?? []).forEach((f) => dt.items.add(f));
      items.forEach((f, i) => dt.items.add(new File([f], f.name && f.name !== "image.png" ? f.name : `pasted-${Date.now()}-${i}.png`, { type: f.type })));
      ref.current.files = dt.files;
      refresh();
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const onReset = () => setTimeout(refresh, 0);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);

  return (
    <div>
      <input
        ref={ref}
        type="file"
        name={name}
        multiple
        accept="image/*,application/pdf"
        onChange={refresh}
        data-testid={testId}
        className="block w-full text-sm text-ink-2 file:mr-3 file:rounded-md file:border file:border-line file:bg-surface-2 file:px-3 file:py-1.5 file:text-ink"
      />
      <span className="mt-1 block text-xs text-muted">Choose photos, or paste an image (Ctrl+V) copied from WhatsApp.</span>
      {previews.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {previews.map((p, i) =>
            p.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={p.url} alt={p.name} className="h-16 w-16 rounded border border-line object-cover" />
            ) : (
              <span key={i} className="rounded border border-line px-2 py-1 text-xs">
                {p.name}
              </span>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Hides table columns by name; choices are remembered in this browser. */
export function ColumnChooser({ storageKey, columns }: { storageKey: string; columns: { key: string; label: string }[] }) {
  const [hidden, setHidden] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(v)) setHidden(v);
    } catch {
      /* storage unavailable */
    }
  }, [storageKey]);
  const toggle = (k: string) => {
    const next = hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k];
    setHidden(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  return (
    <div className="relative">
      <style>{hidden.map((k) => `[data-col="${k}"]{display:none}`).join("\n")}</style>
      <button type="button" className="rounded-md border border-line bg-surface px-3 py-1.5 font-medium hover:bg-surface-2" onClick={() => setOpen((v) => !v)}>
        Columns
      </button>
      {open ? (
        <div className="absolute right-0 z-20 mt-1 w-48 rounded-md border border-line bg-surface p-2 shadow-lg">
          {columns.map((c) => (
            <label key={c.key} className="flex items-center gap-2 rounded px-2 py-1 hover:bg-surface-2">
              <input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => toggle(c.key)} />
              {c.label}
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Shows a details form only after a click; keeps lists tidy. */
export function Reveal({ label, children, defaultOpen = false, testId }: { label: string; children: React.ReactNode; defaultOpen?: boolean; testId?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  return open ? (
    <div>
      {children}
      <button type="button" className="mt-2 text-xs text-ink-2 hover:underline" onClick={() => setOpen(false)}>
        Close
      </button>
    </div>
  ) : (
    <button type="button" className="rounded-md border border-line bg-surface px-3 py-1.5 font-medium hover:bg-surface-2" onClick={() => setOpen(true)} data-testid={testId}>
      {label}
    </button>
  );
}
