"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export const NAV = [
  { href: "/", label: "Dashboard", icon: "▦" },
  { href: "/funds", label: "Funds", icon: "↓" },
  { href: "/expenses", label: "Expenses", icon: "≡" },
  { href: "/payments", label: "Pending Payments", icon: "◷" },
  { href: "/reconcile", label: "Reconcile", icon: "⇄" },
  { href: "/budgets", label: "Budgets and Stages", icon: "◔" },
  { href: "/contractors", label: "Contractors", icon: "⚒" },
  { href: "/vendors", label: "Vendors", icon: "⌂" },
  { href: "/labour", label: "Labour", icon: "☺" },
  { href: "/materials", label: "Materials", icon: "▣" },
  { href: "/receipts", label: "Receipts", icon: "⎙" },
  { href: "/reports", label: "Reports", icon: "▤" },
  { href: "/settings", label: "Settings", icon: "⚙" },
];

export function Sidebar({ projectName }: { projectName: string }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  return (
    <aside className="no-print sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-line bg-surface md:flex">
      <div className="border-b border-line px-4 py-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted">Ghar Hisaab</div>
        <div className="mt-0.5 truncate font-semibold" title={projectName}>
          {projectName}
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto p-2" aria-label="Main">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`mb-0.5 flex items-center gap-2.5 rounded-md px-3 py-1.5 ${active(n.href) ? "bg-accent-soft/60 font-semibold text-accent-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`}
          >
            <span aria-hidden className="w-4 text-center">
              {n.icon}
            </span>
            {n.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

const ADD = [
  { href: "/funds?add=1", label: "Fund given to brother", key: "f" },
  { href: "/expenses/new", label: "Expense", key: "e" },
  { href: "/expenses/collective/new", label: "Collective expense (slip)", key: "c" },
  { href: "/payments", label: "Payment on udhaar", key: "p" },
  { href: "/reconcile", label: "Reconciliation", key: "r" },
  { href: "/labour?add=1", label: "Labour log", key: "l" },
];

export function Header({ pinOn, lockAction }: { pinOn: boolean; lockAction?: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); setMobileNav(false); }
    };
    const outsideNav = (e: PointerEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setMobileNav(false);
    };
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", outsideNav);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("pointerdown", outsideNav);
    };
  }, []);
  useEffect(() => {
    setOpen(false);
    setMobileNav(false);
  }, [path]);
  return (
    <header ref={headerRef} className="no-print sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
      <div className="flex items-center gap-2 px-3 py-2.5 md:gap-3 md:px-6">
        <button type="button" className="shrink-0 rounded-md border border-line px-3 py-1 md:hidden" onClick={() => { setMobileNav((v) => !v); setOpen(false); }} aria-label="Menu" aria-expanded={mobileNav} aria-controls="mobile-navigation">
          ☰
        </button>
        <form
          role="search"
          className="min-w-0 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            const q = new FormData(e.currentTarget).get("q");
            router.push(`/search?q=${encodeURIComponent(String(q || ""))}`);
          }}
        >
          <input
            name="q"
            type="search"
            placeholder="Search…"
            className="w-full max-w-md rounded-md border border-line bg-surface-2 px-3 py-1.5 placeholder:text-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/40"
            aria-label="Search"
          />
        </form>
        {pinOn ? lockAction : null}
        <div className="relative shrink-0" ref={ref}>
          <button type="button" className="rounded-md bg-accent px-3 py-1.5 font-medium text-white hover:brightness-110" onClick={() => { setOpen((v) => !v); setMobileNav(false); }} aria-expanded={open} data-testid="add-menu">
            + Add
          </button>
          {open ? (
            <div className="absolute right-0 mt-1 w-56 overflow-hidden rounded-md border border-line bg-surface shadow-lg" role="menu">
              {ADD.map((a) => (
                <Link key={a.href} href={a.href} onClick={() => setOpen(false)} className="flex min-h-11 items-center px-3 py-2 hover:bg-surface-2" role="menuitem">
                  {a.label}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      {mobileNav ? (
        <nav id="mobile-navigation" aria-label="Mobile navigation" className="grid max-h-[calc(100dvh-70px)] grid-cols-2 gap-1 overflow-y-auto border-t border-line p-2 md:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setMobileNav(false)} aria-current={(n.href === "/" ? path === "/" : path === n.href || path.startsWith(n.href + "/")) ? "page" : undefined} className="flex min-h-11 items-center rounded px-3 py-2 hover:bg-surface-2 aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold">
              {n.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}

export function PrintButton({ label = "Print or save as PDF" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 font-medium hover:bg-surface-2">
      ⎙ {label}
    </button>
  );
}
