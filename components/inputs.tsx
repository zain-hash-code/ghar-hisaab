"use client";
import { useEffect, useRef, useState } from "react";
import { parseAmount, pkr } from "@/lib/format";
import { ChevronDownIcon, ImageIcon, LayersIcon, XIcon } from "./icons";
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
  className = "",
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
  className?: string;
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
    <div className="min-w-0">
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
        className={`${inputCls} num ${className}`}
        data-testid={testId}
        onChange={(e) => {
          setInner(e.target.value);
          onChange?.(e.target.value);
        }}
      />
      {showHint ? (
        <span className={`mt-1 block text-xs num ${parsed === null ? "font-medium text-critical-ink" : "text-muted"}`}>
          {parsed === null ? "Not a valid amount" : `= ${pkr(parsed)}`}
        </span>
      ) : null}
    </div>
  );
}

/** File input for receipt photos. Paste an image anywhere on the page to add it. */
export function ReceiptInput({ name = "receipts", testId }: { name?: string; testId?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const urlsRef = useRef<string[]>([]);
  const [previews, setPreviews] = useState<{ name: string; url: string | null }[]>([]);
  const [dragging, setDragging] = useState(false);

  const refresh = () => {
    const files = Array.from(ref.current?.files ?? []);
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    const next = files.map((f) => ({ name: f.name, url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null }));
    urlsRef.current = next.map((p) => p.url).filter((u): u is string => u !== null);
    setPreviews(next);
  };

  useEffect(() => {
    return () => {
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      urlsRef.current = [];
    };
  }, []);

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

  const clear = () => {
    if (!ref.current) return;
    ref.current.value = "";
    refresh();
  };

  return (
    <div className="min-w-0">
      <div
        className={`relative flex min-h-[92px] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-3 py-3 text-center transition-colors ${
          dragging ? "border-accent bg-accent-soft/30" : "border-line bg-surface-2/35 hover:border-accent/60 hover:bg-surface-2/60"
        }`}
        onDragEnter={() => setDragging(true)}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={() => setDragging(false)}
      >
        <input
          ref={ref}
          type="file"
          name={name}
          multiple
          accept="image/*,application/pdf"
          onChange={refresh}
          data-testid={testId}
          aria-label="Choose photos or drop files"
          className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
        />
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft/80 text-accent-ink">
          <ImageIcon size={17} />
        </div>
        <div className="text-sm font-medium text-ink">
          {previews.length ? `${previews.length} file${previews.length > 1 ? "s" : ""} attached` : "Choose photos, drop files, or paste"}
        </div>
        <div className="text-xs text-muted">Paste an image (Ctrl+V) copied from WhatsApp · Images & PDF</div>
      </div>

      {previews.length ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {previews.map((p, i) => (
            <div key={i} className="flex max-w-[140px] flex-col items-center gap-1 rounded-lg border border-line bg-surface p-1.5 shadow-xs">
              {p.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.url} alt={p.name} className="h-14 w-14 rounded object-cover" />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded bg-surface-2 text-xs font-semibold text-ink-2">PDF</div>
              )}
              <span className="w-full truncate text-center text-[11px] text-ink-2" title={p.name}>
                {p.name}
              </span>
            </div>
          ))}
          <button
            type="button"
            onClick={clear}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:bg-surface-2 hover:text-ink md:min-h-0"
          >
            <XIcon size={13} /> Clear
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Hides table columns by name; choices are remembered in this browser. */
export function ColumnChooser({ storageKey, columns }: { storageKey: string; columns: { key: string; label: string }[] }) {
  const [hidden, setHidden] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(v)) setHidden(v);
    } catch {
      /* storage unavailable */
    }
  }, [storageKey]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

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
    <div ref={wrapRef} className="relative">
      <style>{hidden.map((k) => `[data-col="${k}"]{display:none}`).join("\n")}</style>
      <button
        type="button"
        aria-expanded={open}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink shadow-xs transition-colors hover:bg-surface-2 md:min-h-0"
        onClick={() => setOpen((v) => !v)}
      >
        <LayersIcon size={15} className="text-ink-2" />
        <span>Columns</span>
        {hidden.length > 0 ? <span aria-hidden="true" className="h-2 w-2 rounded-full bg-accent" /> : null}
        <ChevronDownIcon size={14} className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div className="absolute left-0 z-20 mt-1.5 w-52 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-surface p-1.5 shadow-lg sm:left-auto sm:right-0">
          {columns.map((c) => (
            <label key={c.key} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm text-ink hover:bg-surface-2 md:min-h-0">
              <input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => toggle(c.key)} className="rounded border-line accent-accent" />
              <span>{c.label}</span>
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
    <div className="min-w-0">
      {children}
      <button
        type="button"
        className="mt-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:bg-surface-2 hover:text-ink md:min-h-0"
        onClick={() => setOpen(false)}
      >
        <XIcon size={13} />
        Close
      </button>
    </div>
  ) : (
    <button
      type="button"
      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-ink shadow-xs transition-colors hover:bg-surface-2 md:min-h-0"
      onClick={() => setOpen(true)}
      data-testid={testId}
    >
      {label}
    </button>
  );
}
