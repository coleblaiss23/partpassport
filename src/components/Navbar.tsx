"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import Logo from "./Logo";
import { useVault } from "./VaultProvider";
import { btnPrimary } from "./ui";
import { GlobalSearch } from "./search/GlobalSearch";

/**
 * Signed-in IA (fewer doors, deeper rooms):
 * Dashboard · Intake · Parts · Fleet · Registry
 * Account holds billing, API keys, tutorials, sample report.
 */
const PRIMARY_AUTH = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dashboard/check", label: "Intake", match: ["/dashboard/check", "/dashboard/settings/avl"] },
  { href: "/dashboard/parts", label: "Parts", match: [
      "/dashboard/parts",
      "/dashboard/records",
      "/dashboard/custody",
      "/dashboard/events",
      "/dashboard/import",
      "/dashboard/audit-share",
      "/dashboard/uploads",
      "/dashboard/compliance",
    ] },
  { href: "/dashboard/fleet", label: "Fleet" },
  { href: "/", label: "Registry" },
] as const;

const PRIMARY_PUBLIC = [
  { href: "/", label: "Registry" },
  { href: "/check", label: "Free check" },
  { href: "/about", label: "About" },
  { href: "/pricing", label: "Pricing" },
] as const;

const INTAKE_LINKS = [
  { href: "/dashboard/check", label: "Certificate check", hint: "8130-3 / Form 1" },
  { href: "/dashboard/settings/avl", label: "Approved vendors", hint: "AVL" },
] as const;

const PARTS_LINKS = [
  { href: "/dashboard/parts", label: "Parts hub", hint: "Overview" },
  { href: "/dashboard/parts/new", label: "Register part", hint: "New serial" },
  { href: "/dashboard/records", label: "Records", hint: "Checks & parts" },
  { href: "/dashboard/custody", label: "Custody", hint: "Who holds what" },
  { href: "/dashboard/events/new", label: "Log event", hint: "Signed chain" },
  { href: "/dashboard/audit-share", label: "Share package", hint: "Auditor link" },
  { href: "/dashboard/compliance", label: "Compliance", hint: "Alerts due" },
  { href: "/dashboard/import", label: "Import", hint: "Bulk" },
  { href: "/dashboard/uploads", label: "Logbook uploads", hint: "Documents" },
] as const;

const ACCOUNT_LINKS = [
  { href: "/dashboard/setup", label: "Signing setup" },
  { href: "/dashboard/settings/api-keys", label: "API keys" },
  { href: "/dashboard/settings/reading", label: "Certificate reading" },
  { href: "/billing", label: "Billing" },
  { href: "/pricing", label: "Pricing" },
  { href: "/tutorials", label: "Tutorials" },
  { href: "/sample-report", label: "Sample report" },
] as const;

type LinkItem = { href: string; label: string; match?: readonly string[] };

function pathMatches(path: string, href: string, match?: readonly string[]) {
  if (match?.length) {
    return match.some((m) => path === m || path.startsWith(m + "/"));
  }
  if (href === "/") return path === "/" || path.startsWith("/verify") || path.startsWith("/sample-part");
  if (href === "/dashboard") return path === "/dashboard";
  if (href === "/dashboard/fleet") return path === "/dashboard/fleet" || path.startsWith("/dashboard/fleet/");
  if (href === "/dashboard/parts") {
    return PARTS_LINKS.some((l) => path === l.href || path.startsWith(l.href + "/"));
  }
  if (href === "/dashboard/check") {
    return path === "/dashboard/check" || path.startsWith("/dashboard/settings/avl");
  }
  return path === href || path.startsWith(href + "/");
}

function NavLink({
  href,
  label,
  path,
  match,
  onClick,
  block,
}: {
  href: string;
  label: string;
  path: string;
  match?: readonly string[];
  onClick?: () => void;
  block?: boolean;
}) {
  const active = pathMatches(path, href, match);
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`${block ? "block px-3 py-2.5" : "px-3 py-2"} text-[13px] tracking-wide transition-colors ${
        active
          ? "font-medium text-pp-text shadow-[inset_0_-2px_0_0_var(--pp-amber)]"
          : "text-pp-secondary hover:text-pp-text"
      }`}
    >
      {label}
    </Link>
  );
}

function NavMenu({
  label,
  open,
  setOpen,
  active,
  menuRef,
  children,
  align = "left",
}: {
  label: string;
  open: boolean;
  setOpen: (v: boolean | ((o: boolean) => boolean)) => void;
  active: boolean;
  menuRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
  align?: "left" | "right";
}) {
  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
        className={`px-3 py-2 text-[13px] tracking-wide transition-colors ${
          active || open
            ? "font-medium text-pp-text shadow-[inset_0_-2px_0_0_var(--pp-amber)]"
            : "text-pp-secondary hover:text-pp-text"
        }`}
      >
        {label}
        <span className="ml-1 text-pp-muted" aria-hidden>
          ▾
        </span>
      </button>
      {open && (
        <div
          role="menu"
          className={`absolute top-full z-50 mt-2 min-w-[15rem] border border-pp-border-strong bg-pp-surface py-1 ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

function MenuRow({
  href,
  label,
  hint,
  path,
  onClick,
}: {
  href: string;
  label: string;
  hint?: string;
  path: string;
  onClick: () => void;
}) {
  const active = pathMatches(path, href);
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClick}
      className={`flex items-baseline justify-between gap-4 px-4 py-2 text-sm ${
        active ? "text-pp-text" : "text-pp-secondary hover:bg-pp-surface-2 hover:text-pp-text"
      }`}
    >
      <span>{label}</span>
      {hint ? <span className="text-[11px] text-pp-muted">{hint}</span> : null}
    </Link>
  );
}

export default function Navbar() {
  const path = usePathname() ?? "/";
  const router = useRouter();
  const v = useVault();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [partsOpen, setPartsOpen] = useState(false);
  const [acctOpen, setAcctOpen] = useState(false);
  const intakeRef = useRef<HTMLDivElement>(null);
  const partsRef = useRef<HTMLDivElement>(null);
  const acctRef = useRef<HTMLDivElement>(null);

  const signedIn = !!v.org;

  const [menuPath, setMenuPath] = useState(path);
  if (menuPath !== path) {
    setMenuPath(path);
    setIntakeOpen(false);
    setPartsOpen(false);
    setAcctOpen(false);
    setMobileOpen(false);
  }

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (intakeRef.current && !intakeRef.current.contains(t)) setIntakeOpen(false);
      if (partsRef.current && !partsRef.current.contains(t)) setPartsOpen(false);
      if (acctRef.current && !acctRef.current.contains(t)) setAcctOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const primary = signedIn ? PRIMARY_AUTH : PRIMARY_PUBLIC;

  const accountMenu = !v.ready ? null : signedIn ? (
    <div className="relative" ref={acctRef}>
      <button
        type="button"
        aria-expanded={acctOpen}
        aria-haspopup="menu"
        onClick={() => setAcctOpen((o) => !o)}
        className="flex items-center gap-2 px-2 py-1.5 text-sm text-pp-secondary transition-colors hover:text-pp-text"
      >
        <span
          className={`h-1.5 w-1.5 ${v.unlocked ? "bg-pp-pass" : "bg-pp-amber"}`}
          aria-hidden
        />
        <span className="max-w-[9rem] truncate text-pp-text">{v.org!.name}</span>
        <span className="text-pp-muted" aria-hidden>
          ▾
        </span>
      </button>
      {acctOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 min-w-[12rem] border border-pp-border-strong bg-pp-surface py-1"
        >
          <p className="px-4 py-1.5 text-xs text-pp-muted">
            {v.unlocked ? "Vault unlocked" : "Vault locked"}
          </p>
          {ACCOUNT_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              role="menuitem"
              onClick={() => setAcctOpen(false)}
              className={`block px-4 py-2 text-sm ${
                pathMatches(path, l.href)
                  ? "text-pp-text"
                  : "text-pp-secondary hover:bg-pp-surface-2 hover:text-pp-text"
              }`}
            >
              {l.label}
            </Link>
          ))}
          {v.unlocked && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                v.lock();
                setAcctOpen(false);
              }}
              className="block w-full px-4 py-2 text-left text-sm text-pp-secondary hover:bg-pp-surface-2 hover:text-pp-text"
            >
              Lock vault
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              setAcctOpen(false);
              await v.signOut();
              router.push("/");
              router.refresh();
            }}
            className="block w-full border-t border-pp-border px-4 py-2 text-left text-sm text-pp-secondary hover:bg-pp-surface-2 hover:text-pp-text"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  ) : (
    <div className="flex items-center gap-2">
      <Link
        href="/login"
        className="px-3 py-2 text-[13px] tracking-wide text-pp-secondary transition-colors hover:text-pp-text"
      >
        Login
      </Link>
      <Link
        href="/connect"
        className="px-3 py-2 text-[13px] tracking-wide text-pp-secondary transition-colors hover:text-pp-text"
      >
        Connect
      </Link>
      <Link href="/request-access" className={btnPrimary}>
        Request access
      </Link>
    </div>
  );

  function renderPrimaryDesktop(item: LinkItem) {
    if (item.href === "/dashboard/check") {
      return (
        <NavMenu
          key={item.href}
          label="Intake"
          open={intakeOpen}
          setOpen={setIntakeOpen}
          active={pathMatches(path, item.href, item.match)}
          menuRef={intakeRef}
        >
          {INTAKE_LINKS.map((l) => (
            <MenuRow
              key={l.href}
              href={l.href}
              label={l.label}
              hint={l.hint}
              path={path}
              onClick={() => setIntakeOpen(false)}
            />
          ))}
        </NavMenu>
      );
    }
    if (item.href === "/dashboard/parts") {
      return (
        <NavMenu
          key={item.href}
          label="Parts"
          open={partsOpen}
          setOpen={setPartsOpen}
          active={pathMatches(path, item.href, item.match)}
          menuRef={partsRef}
        >
          {PARTS_LINKS.map((l) => (
            <MenuRow
              key={l.href}
              href={l.href}
              label={l.label}
              hint={l.hint}
              path={path}
              onClick={() => setPartsOpen(false)}
            />
          ))}
        </NavMenu>
      );
    }
    return (
      <NavLink
        key={item.href + item.label}
        href={item.href}
        label={item.label}
        path={path}
        match={item.match}
      />
    );
  }

  return (
    <header className="sticky top-0 z-50 border-b border-pp-border bg-pp-bg">
      <nav className="flex h-20 items-center justify-between gap-4 px-4 md:px-8" aria-label="Main">
        <Link href={signedIn ? "/dashboard" : "/"} aria-label="SerialAV home" className="shrink-0">
          <Logo size={32} />
        </Link>

        <div className="hidden flex-1 items-center gap-1 md:flex">
          {primary.map((l) => renderPrimaryDesktop(l))}
          {signedIn && (
            <div className="ml-2 min-w-[10rem] max-w-sm flex-1 px-1">
              <GlobalSearch compact />
            </div>
          )}
        </div>

        <div className="hidden md:block">{accountMenu}</div>

        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-label="Toggle menu"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="border border-pp-border-strong px-3 py-1.5 text-xs text-pp-secondary md:hidden"
        >
          {mobileOpen ? "Close" : "Menu"}
        </button>
      </nav>

      {mobileOpen && (
        <div className="max-h-[80vh] space-y-1 overflow-y-auto border-t border-pp-border bg-pp-bg px-4 py-3 md:hidden">
          {signedIn && (
            <div className="mb-3 px-1">
              <GlobalSearch />
            </div>
          )}
          <p className="px-3 pt-1 text-xs text-pp-muted">Navigate</p>
          {primary.map((l) => (
            <NavLink
              key={l.href + l.label}
              href={l.href}
              label={l.label}
              path={path}
              match={"match" in l ? l.match : undefined}
              onClick={() => setMobileOpen(false)}
              block
            />
          ))}
          {signedIn && (
            <>
              <p className="px-3 pt-3 text-xs text-pp-muted">Intake</p>
              {INTAKE_LINKS.map((l) => (
                <NavLink
                  key={l.href}
                  href={l.href}
                  label={l.label}
                  path={path}
                  onClick={() => setMobileOpen(false)}
                  block
                />
              ))}
              <p className="px-3 pt-3 text-xs text-pp-muted">Parts</p>
              {PARTS_LINKS.map((l) => (
                <NavLink
                  key={l.href}
                  href={l.href}
                  label={l.label}
                  path={path}
                  onClick={() => setMobileOpen(false)}
                  block
                />
              ))}
              <p className="px-3 pt-3 text-xs text-pp-muted">Account</p>
              {ACCOUNT_LINKS.map((l) => (
                <NavLink
                  key={l.href}
                  href={l.href}
                  label={l.label}
                  path={path}
                  onClick={() => setMobileOpen(false)}
                  block
                />
              ))}
            </>
          )}
          <div className="pt-3" onClick={() => setMobileOpen(false)}>
            {accountMenu}
          </div>
        </div>
      )}
    </header>
  );
}
