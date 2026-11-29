"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { ExpenseFormLookups } from "./ExpenseForm";
import { QuickLogDrawer, type QuickLogTab } from "./QuickLogDrawer";
import {
  BarChartIcon,
  ChevronDownIcon,
  ClockIcon,
  DashboardIcon,
  HardHatIcon,
  HomeIcon,
  ImageIcon,
  MenuIcon,
  MonitorIcon,
  MoonIcon,
  PackageIcon,
  PlusIcon,
  PrinterIcon,
  ReceiptListIcon,
  ScaleIcon,
  SettingsIcon,
  StagesIcon,
  StoreIcon,
  SunIcon,
  UsersIcon,
  WalletIcon,
  XIcon,
  ZapIcon,
} from "./icons";

export type ThemeMode = "light" | "dark" | "system";

type NavItem = {
  href: string;
  label: string;
  icon: (props: { size?: number; className?: string }) => ReactNode;
  badgeKey?: "pending" | "inbox";
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [{ href: "/", label: "Dashboard", icon: DashboardIcon }],
  },
  {
    title: "Money & Cash",
    items: [
      { href: "/funds", label: "Funds", icon: WalletIcon },
      { href: "/expenses", label: "Expenses", icon: ReceiptListIcon },
      { href: "/payments", label: "Pending Payments", icon: ClockIcon, badgeKey: "pending" },
      { href: "/reconcile", label: "Reconcile", icon: ScaleIcon },
    ],
  },
  {
    title: "Site & People",
    items: [
      { href: "/budgets", label: "Budgets and Stages", icon: StagesIcon },
      { href: "/contractors", label: "Contractors", icon: HardHatIcon },
      { href: "/vendors", label: "Vendors", icon: StoreIcon },
      { href: "/labour", label: "Labour", icon: UsersIcon },
      { href: "/materials", label: "Materials", icon: PackageIcon },
    ],
  },
  {
    title: "Slips & Reports",
    items: [
      { href: "/receipts", label: "Receipts", icon: ImageIcon, badgeKey: "inbox" },
      { href: "/reports", label: "Reports", icon: BarChartIcon },
    ],
  },
  {
    title: "Vault",
    items: [{ href: "/settings", label: "Settings", icon: SettingsIcon }],
  },
];

export const NAV = NAV_GROUPS.flatMap((g) => g.items.map(({ href, label }) => ({ href, label })));

const ADD = [
  { href: "/funds?add=1", label: "Fund given to brother", shortcut: "Alt+F" },
  { href: "/expenses/new", label: "Expense", shortcut: "Alt+E" },
  { href: "/expenses/collective/new", label: "Collective expense (slip)" },
  { href: "/payments", label: "Payment on udhaar" },
  { href: "/reconcile", label: "Reconciliation" },
  { href: "/labour?add=1", label: "Labour log", shortcut: "Alt+L" },
];

function isRouteActive(path: string, href: string): boolean {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

function useThemeState(externalTheme?: ThemeMode, externalChange?: (t: ThemeMode) => void) {
  const [innerTheme, setInnerTheme] = useState<ThemeMode>("system");

  useEffect(() => {
    if (externalTheme !== undefined) return;
    try {
      const saved = localStorage.getItem("gh:theme");
      if (saved === "light" || saved === "dark" || saved === "system") {
        setInnerTheme(saved);
      }
    } catch {
      /* storage unavailable */
    }
  }, [externalTheme]);

  const applyTheme = useCallback(
    (next: ThemeMode) => {
      if (externalChange) {
        externalChange(next);
        return;
      }
      setInnerTheme(next);
      try {
        if (next === "system") {
          document.documentElement.removeAttribute("data-theme");
          localStorage.setItem("gh:theme", "system");
        } else {
          document.documentElement.setAttribute("data-theme", next);
          localStorage.setItem("gh:theme", next);
        }
      } catch {
        /* storage unavailable */
      }
    },
    [externalChange],
  );

  return {
    theme: externalTheme ?? innerTheme,
    setTheme: applyTheme,
  };
}

function ThemeSwitcher({
  theme,
  onChange,
  testIdPrefix = "theme",
}: {
  theme: ThemeMode;
  onChange: (t: ThemeMode) => void;
  testIdPrefix?: string;
}) {
  const opts: { id: ThemeMode; label: string; icon: ReactNode }[] = [
    { id: "light", label: "Light", icon: <SunIcon size={13} /> },
    { id: "dark", label: "Dark", icon: <MoonIcon size={13} /> },
    { id: "system", label: "System", icon: <MonitorIcon size={13} /> },
  ];
  return (
    <div className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-surface-2/60 p-1" role="group" aria-label="Theme">
      {opts.map((o) => {
        const active = theme === o.id;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            aria-pressed={active}
            data-testid={`${testIdPrefix}-${o.id}`}
            className={`inline-flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              active ? "bg-surface text-ink shadow-xs" : "text-ink-2 hover:text-ink"
            }`}
          >
            {o.icon}
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Sidebar({
  projectName,
  inboxCount = 0,
  pendingCount = 0,
  theme: externalTheme,
  onThemeChange,
}: {
  projectName: string;
  inboxCount?: number;
  pendingCount?: number;
  theme?: ThemeMode;
  onThemeChange?: (t: ThemeMode) => void;
}) {
  const path = usePathname();
  const { theme, setTheme } = useThemeState(externalTheme, onThemeChange);

  const badgeFor = (key?: "pending" | "inbox") => {
    if (key === "pending" && pendingCount > 0) return { count: pendingCount, cls: "bg-warning/20 text-warning-ink" };
    if (key === "inbox" && inboxCount > 0) return { count: inboxCount, cls: "bg-accent-soft text-accent-ink" };
    return null;
  };

  return (
    <aside className="no-print sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
      <div className="border-b border-line px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
            <HomeIcon size={16} />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Ghar Hisaab</div>
            <div className="truncate text-sm font-bold text-ink" title={projectName}>
              {projectName}
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3" aria-label="Main">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="mb-1 px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted">{group.title}</div>
            <div className="space-y-0.5">
              {group.items.map((n) => {
                const IconComp = n.icon;
                const active = isRouteActive(path, n.href);
                const badge = badgeFor(n.badgeKey);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    aria-label={n.label}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                      active
                        ? "bg-accent-soft/80 font-semibold text-accent-ink"
                        : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                    }`}
                  >
                    <IconComp size={16} className={active ? "text-accent-ink" : "text-muted"} />
                    <span className="min-w-0 flex-1 truncate">{n.label}</span>
                    {badge ? (
                      <span aria-hidden="true" className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none num ${badge.cls}`}>
                        {badge.count}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-2.5">
        <ThemeSwitcher theme={theme} onChange={setTheme} testIdPrefix="theme" />
      </div>
    </aside>
  );
}

export function Header({
  pinOn,
  lockAction,
  onQuickLog,
  mobileNav: externalMobileNav,
  setMobileNav: externalSetMobileNav,
  theme: externalTheme,
  onThemeChange,
  inboxCount = 0,
  pendingCount = 0,
  ignoreOutsideRef,
}: {
  pinOn: boolean;
  lockAction?: ReactNode;
  onQuickLog?: (tab?: QuickLogTab) => void;
  mobileNav?: boolean;
  setMobileNav?: (v: boolean | ((prev: boolean) => boolean)) => void;
  theme?: ThemeMode;
  onThemeChange?: (t: ThemeMode) => void;
  inboxCount?: number;
  pendingCount?: number;
  ignoreOutsideRef?: React.RefObject<HTMLElement | null>;
}) {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [innerMobileNav, setInnerMobileNav] = useState(false);
  const mobileNav = externalMobileNav ?? innerMobileNav;
  const setMobileNav = externalSetMobileNav ?? setInnerMobileNav;
  const { theme, setTheme } = useThemeState(externalTheme, onThemeChange);
  const ref = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const outsideNav = (e: PointerEvent) => {
      const target = e.target as Node;
      if (headerRef.current?.contains(target)) return;
      if (ignoreOutsideRef?.current?.contains(target)) return;
      setMobileNav(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setMobileNav(false);
        return;
      }
      if (!onQuickLog) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) return;
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === "e") {
          e.preventDefault();
          setOpen(false);
          setMobileNav(false);
          onQuickLog("expense");
        } else if (k === "f") {
          e.preventDefault();
          setOpen(false);
          setMobileNav(false);
          onQuickLog("fund");
        } else if (k === "l") {
          e.preventDefault();
          setOpen(false);
          setMobileNav(false);
          onQuickLog("labour");
        }
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("pointerdown", outsideNav);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("pointerdown", outsideNav);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [ignoreOutsideRef, onQuickLog, setMobileNav]);

  useEffect(() => {
    setOpen(false);
    setMobileNav(false);
  }, [path, setMobileNav]);

  const badgeFor = (key?: "pending" | "inbox") => {
    if (key === "pending" && pendingCount > 0) return pendingCount;
    if (key === "inbox" && inboxCount > 0) return inboxCount;
    return 0;
  };

  return (
    <header ref={headerRef} className="no-print sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
      <div className="flex items-center gap-1.5 px-2.5 py-2 sm:gap-2.5 sm:px-4 md:gap-3 md:px-6">
        <button
          type="button"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink hover:bg-surface-2 md:hidden cursor-pointer"
          onClick={() => {
            setMobileNav((v) => !v);
            setOpen(false);
          }}
          aria-label="Menu"
          aria-expanded={mobileNav}
          aria-controls="mobile-navigation"
        >
          {mobileNav ? <XIcon size={18} /> : <MenuIcon size={18} />}
        </button>

        <form
          role="search"
          className="relative min-w-0 flex-1 max-w-md"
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
            className="w-full min-w-0 rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-ink placeholder:text-muted focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/25"
            aria-label="Search"
          />
        </form>

        {pinOn ? lockAction : null}

        {onQuickLog ? (
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setMobileNav(false);
              onQuickLog("expense");
            }}
            aria-label="Quick Log"
            title="Quick Log (Alt+E)"
            data-testid="quick-log-trigger"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-sm font-semibold text-white shadow-xs transition-all hover:brightness-110 sm:px-3 cursor-pointer"
          >
            <ZapIcon size={15} />
            <span className="sr-only sm:not-sr-only">Quick Log</span>
          </button>
        ) : null}

        <div className="relative shrink-0" ref={ref}>
          <button
            type="button"
            className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold transition-colors sm:px-3 cursor-pointer ${
              onQuickLog
                ? "border border-line bg-surface text-ink shadow-xs hover:bg-surface-2"
                : "bg-accent text-white shadow-xs hover:brightness-110"
            }`}
            onClick={() => {
              setOpen((v) => !v);
              setMobileNav(false);
            }}
            aria-expanded={open}
            data-testid="add-menu"
          >
            <PlusIcon size={14} />
            <span>Add</span>
            <ChevronDownIcon size={13} className="hidden text-muted sm:inline" />
          </button>
          {open ? (
            <div className="absolute right-0 mt-1.5 w-60 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-lg" role="menu">
              {ADD.map((a) => (
                <Link
                  key={a.href}
                  href={a.href}
                  aria-label={a.label}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center justify-between rounded-lg px-3 py-2 text-sm text-ink hover:bg-surface-2"
                  role="menuitem"
                >
                  <span>{a.label}</span>
                  {a.shortcut ? (
                    <span aria-hidden="true" className="hidden text-[11px] font-medium text-muted sm:inline">
                      {a.shortcut}
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {mobileNav ? (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className="max-h-[calc(100dvh-64px)] space-y-3 overflow-y-auto border-t border-line bg-surface p-3 pb-24 md:hidden"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="mb-1 px-2 text-[11px] font-bold uppercase tracking-wider text-muted">{group.title}</div>
              <div className="grid grid-cols-2 gap-1">
                {group.items.map((n) => {
                  const IconComp = n.icon;
                  const active = isRouteActive(path, n.href);
                  const count = badgeFor(n.badgeKey);
                  return (
                    <Link
                      key={n.href}
                      href={n.href}
                      aria-label={n.label}
                      onClick={() => setMobileNav(false)}
                      aria-current={active ? "page" : undefined}
                      className="flex min-h-11 items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold aria-[current=page]:text-accent-ink"
                    >
                      <IconComp size={15} className="shrink-0" />
                      <span className="min-w-0 flex-1 truncate">{n.label}</span>
                      {count > 0 ? (
                        <span aria-hidden="true" className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[11px] font-bold num text-ink">
                          {count}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="border-t border-line pt-2.5">
            <div className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-muted">Appearance</div>
            <ThemeSwitcher theme={theme} onChange={setTheme} testIdPrefix="mobile-theme" />
          </div>
        </nav>
      ) : null}
    </header>
  );
}

export function AppShell({
  projectName,
  pinOn,
  lockAction,
  lookups,
  defaults,
  defaultStageId,
  today,
  inboxCount = 0,
  pendingCount = 0,
  children,
}: {
  projectName: string;
  pinOn: boolean;
  lockAction?: ReactNode;
  lookups: ExpenseFormLookups;
  defaults: { mistri: number; mazdoor: number };
  defaultStageId: number | null;
  today: string;
  inboxCount?: number;
  pendingCount?: number;
  children: ReactNode;
}) {
  const path = usePathname();
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [quickLogTab, setQuickLogTab] = useState<QuickLogTab>("expense");
  const [mobileNav, setMobileNav] = useState(false);
  const { theme, setTheme } = useThemeState();
  const bottomNavRef = useRef<HTMLElement>(null);

  const openQuickLog = useCallback((tab: QuickLogTab = "expense") => {
    setMobileNav(false);
    setQuickLogTab(tab);
    setQuickLogOpen(true);
  }, []);

  return (
    <div className="flex min-h-screen">
      <Sidebar
        projectName={projectName}
        inboxCount={inboxCount}
        pendingCount={pendingCount}
        theme={theme}
        onThemeChange={setTheme}
      />

      <div className="min-w-0 flex-1">
        <Header
          pinOn={pinOn}
          lockAction={lockAction}
          onQuickLog={openQuickLog}
          mobileNav={mobileNav}
          setMobileNav={setMobileNav}
          theme={theme}
          onThemeChange={setTheme}
          inboxCount={inboxCount}
          pendingCount={pendingCount}
          ignoreOutsideRef={bottomNavRef}
        />
        <main className="print-full mx-auto max-w-[1400px] p-4 pb-24 md:p-6 md:pb-8">{children}</main>
      </div>

      <nav
        ref={bottomNavRef}
        aria-label="Mobile quick navigation"
        className="md:hidden no-print fixed bottom-0 inset-x-0 z-30 border-t border-line bg-surface/95 backdrop-blur"
      >
        <div className="grid grid-cols-5 items-end px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1">
          <Link
            href="/"
            aria-label="Home"
            aria-current={path === "/" ? "page" : undefined}
            className={`inline-flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1 text-[10px] font-medium ${
              path === "/" ? "text-accent-ink font-semibold" : "text-ink-2"
            }`}
          >
            <HomeIcon size={18} />
            <span className="truncate leading-tight">Home</span>
          </Link>

          <Link
            href="/expenses"
            aria-label="Expenses"
            aria-current={isRouteActive(path, "/expenses") ? "page" : undefined}
            className={`inline-flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1 text-[10px] font-medium ${
              isRouteActive(path, "/expenses") ? "text-accent-ink font-semibold" : "text-ink-2"
            }`}
          >
            <ReceiptListIcon size={18} />
            <span className="truncate leading-tight">Expenses</span>
          </Link>

          <div className="flex justify-center pb-0.5">
            <button
              type="button"
              onClick={() => openQuickLog("expense")}
              data-testid="mobile-quick-log"
              className="-mt-4 inline-flex h-12 w-14 flex-col items-center justify-center gap-0.5 rounded-2xl bg-accent text-white shadow-md ring-2 ring-surface transition-transform active:scale-95 cursor-pointer"
            >
              <ZapIcon size={16} />
              <span className="text-[10px] font-bold leading-none whitespace-nowrap">+ Log</span>
            </button>
          </div>

          <Link
            href="/receipts"
            aria-label="Receipts"
            aria-current={isRouteActive(path, "/receipts") ? "page" : undefined}
            className={`relative inline-flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1 text-[10px] font-medium ${
              isRouteActive(path, "/receipts") ? "text-accent-ink font-semibold" : "text-ink-2"
            }`}
          >
            <span className="relative inline-flex">
              <ImageIcon size={18} />
              {inboxCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute -right-2 -top-1 rounded-full bg-accent px-1 text-[9px] font-bold leading-tight text-white num"
                >
                  {inboxCount > 9 ? "9+" : inboxCount}
                </span>
              ) : null}
            </span>
            <span className="truncate leading-tight">Receipts</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileNav((v) => !v)}
            aria-label="More"
            aria-expanded={mobileNav}
            aria-controls="mobile-navigation"
            className={`inline-flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1 text-[10px] font-medium cursor-pointer ${
              mobileNav ? "text-accent-ink font-semibold" : "text-ink-2"
            }`}
          >
            {mobileNav ? <XIcon size={18} /> : <MenuIcon size={18} />}
            <span className="truncate leading-tight">More</span>
          </button>
        </div>
      </nav>

      <QuickLogDrawer
        open={quickLogOpen}
        onClose={() => setQuickLogOpen(false)}
        lookups={lookups}
        defaults={defaults}
        defaultStageId={defaultStageId}
        today={today}
        initialTab={quickLogTab}
      />
    </div>
  );
}

export function PrintButton({ label = "Print or save as PDF" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink shadow-xs hover:bg-surface-2 cursor-pointer"
    >
      <PrinterIcon size={15} />
      <span>{label}</span>
    </button>
  );
}
