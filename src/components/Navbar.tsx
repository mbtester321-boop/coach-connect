"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, use, useState } from "react";
import { Dumbbell, Menu, X } from "lucide-react";
import { signOut } from "@/app/auth/actions";
import type { Viewer } from "@/lib/auth";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/coaches", label: "Browse Coaches" },
  { href: "/coach", label: "Coach Dashboard" },
  { href: "/athlete", label: "Athlete Dashboard" },
];

type ViewerPromise = Promise<Viewer | null>;

export default function Navbar({ viewer }: { viewer: ViewerPromise }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
      <nav
        aria-label="Main"
        className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6"
      >
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 font-semibold tracking-tight text-slate-900 dark:text-white"
          onClick={close}
        >
          <span className="grid size-8 place-items-center rounded-lg bg-indigo-600 text-white">
            <Dumbbell className="size-4" aria-hidden />
          </span>
          <span className="text-lg">
            Coach<span className="text-indigo-600 dark:text-indigo-400">Connect</span>
          </span>
        </Link>

        {/* Desktop links. The current path is only known per request. */}
        <ul className="ml-4 hidden items-center gap-1 md:flex">
          <Suspense fallback={<NavItems pathname={null} />}>
            <CurrentNavItems />
          </Suspense>
        </ul>

        <div className="ml-auto hidden items-center gap-2 md:flex">
          <Suspense>
            <Account viewer={viewer} />
          </Suspense>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          className="ml-auto grid size-10 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div
          id="mobile-nav"
          className="border-t border-slate-200 bg-white md:hidden dark:border-slate-800 dark:bg-slate-950"
        >
          <ul className="mx-auto max-w-6xl space-y-1 px-4 pt-3 sm:px-6">
            <Suspense fallback={<NavItems pathname={null} onNavigate={close} />}>
              <CurrentNavItems onNavigate={close} />
            </Suspense>
          </ul>
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
            <Suspense>
              <Account viewer={viewer} onNavigate={close} />
            </Suspense>
          </div>
        </div>
      )}
    </header>
  );
}

function CurrentNavItems({ onNavigate }: { onNavigate?: () => void }) {
  return <NavItems pathname={usePathname()} onNavigate={onNavigate} />;
}

function NavItems({
  pathname,
  onNavigate,
}: {
  pathname: string | null;
  onNavigate?: () => void;
}) {
  return navLinks.map(({ href, label }) => {
    const active =
      pathname === href || (href !== "/" && pathname?.startsWith(`${href}/`));
    return (
      <li key={href}>
        <Link
          href={href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={`block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            active
              ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          }`}
        >
          {label}
        </Link>
      </li>
    );
  });
}

const linkClass =
  "rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white";

function Account({
  viewer: viewerPromise,
  onNavigate,
}: {
  viewer: ViewerPromise;
  onNavigate?: () => void;
}) {
  const viewer = use(viewerPromise);

  if (!viewer) {
    return (
      <>
        <Link href="/login" onClick={onNavigate} className={linkClass}>
          Log in
        </Link>
        <Link
          href="/login"
          onClick={onNavigate}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
        >
          Get Started
        </Link>
      </>
    );
  }

  return (
    <>
      <Link
        href={viewer.role ? `/${viewer.role}` : "/onboarding"}
        onClick={onNavigate}
        className={`${linkClass} flex items-center gap-2`}
      >
        <span className="max-w-40 truncate">{viewer.name}</span>
        {viewer.role && (
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700 capitalize dark:bg-indigo-950 dark:text-indigo-300">
            {viewer.role}
          </span>
        )}
      </Link>
      <form action={signOut}>
        <button type="submit" className={`${linkClass} cursor-pointer`}>
          Sign Out
        </button>
      </form>
    </>
  );
}
