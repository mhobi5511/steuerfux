"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FileText, Receipt, Wallet, Route, MoreHorizontal, LogOut, X } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { BuchhaltungSelector } from "@/components/layout/buchhaltung-selector";
import { appName, navItems } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Buchhaltung } from "@/lib/db-types";

const mobileItems = [
  { href: "/dashboard", label: "Dashboard", full: "Dashboard", icon: LayoutDashboard },
  { href: "/rechnungen", label: "Rechnungen", full: "Rechnungen", icon: FileText },
  { href: "/ausgaben", label: "Ausgaben", full: "Ausgaben", icon: Receipt },
  { href: "/wealth-first", label: "Wealth", full: "Wealth First", icon: Wallet },
  { href: "/fahrten-reisen", label: "Fahrten", full: "Fahrten & Reisen", icon: Route }
];

export function Sidebar({ buchhaltungen = [], activeBuchhaltung = null }: { buchhaltungen?: Buchhaltung[]; activeBuchhaltung?: Buchhaltung | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const primaryItems = navItems.filter((item) => mobileItems.some((mobile) => mobile.href === item.href));
  const secondaryItems = navItems.filter((item) => !primaryItems.includes(item));
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const secondaryActive = secondaryItems.some((item) => active(item.href));
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  const navLink = (item: typeof navItems[number]) => <Link key={item.href} href={item.href} aria-current={active(item.href) ? "page" : undefined} className={cn("rounded-2xl px-4 py-3 text-[15px] font-medium transition focus-visible:ring-2 focus-visible:ring-brand-500", active(item.href) ? "bg-brand-600 text-white" : "bg-slate-50 text-slate-700 hover:bg-slate-100")}>{item.label}</Link>;
  const selector = <BuchhaltungSelector buchhaltungen={buchhaltungen} activeBuchhaltung={activeBuchhaltung} />;
  const signOut = <form action={logout}><button type="submit" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700"><LogOut aria-hidden="true" className="h-4 w-4" />Abmelden</button></form>;
  return <>
    <header className="flex min-w-0 items-center justify-between gap-3 border-b border-slate-200 pb-3 lg:hidden"><p className="font-semibold text-slate-950">{appName}</p><p className="min-w-0 truncate text-sm text-slate-600">{activeBuchhaltung?.name ?? "Buchhaltung wählen"}</p></header>
    <nav aria-label="Hauptnavigation mobil" className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-slate-200 bg-white shadow-lg lg:hidden">
      {mobileItems.map(({ href, label, full, icon: Icon }) => <Link key={href} href={href} aria-label={full} aria-current={active(href) ? "page" : undefined} className={cn("flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 py-2 text-[10px] font-medium focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500", active(href) ? "bg-slate-100 text-brand-700" : "text-slate-600")}><Icon aria-hidden="true" className="h-5 w-5" /><span>{label}</span></Link>)}
      <button ref={more} type="button" aria-label="Mehr, Buchhaltung und Abmelden" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className={cn("flex min-h-16 flex-col items-center justify-center gap-1 text-[10px] font-medium focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500", secondaryActive || open ? "bg-slate-100 text-brand-700" : "text-slate-600")}><MoreHorizontal aria-hidden="true" className="h-5 w-5" /><span>Mehr</span></button>
    </nav>
    {open ? <dialog ref={dialog} aria-labelledby="mobile-more-title" onCancel={() => { setOpen(false); more.current?.focus(); }} className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-2xl bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/50">
      <div className="mb-5 flex items-center justify-between gap-3"><h2 id="mobile-more-title" className="text-xl font-semibold">Mehr</h2><button type="button" aria-label="Menü schließen" className="flex h-12 w-12 items-center justify-center rounded-xl hover:bg-slate-100" onClick={() => { setOpen(false); more.current?.focus(); }}><X className="h-5 w-5" /></button></div>
      <nav aria-label="Weitere Bereiche" className="grid gap-2">{secondaryItems.map(navLink)}</nav><div className="my-5">{selector}</div>
      <details className="mb-5 rounded-xl bg-slate-50 p-4 text-sm"><summary className="min-h-8 cursor-pointer font-medium">Steuerfux installieren</summary><div className="mt-3 space-y-3 leading-6 text-slate-600"><p>Android: Wähle im Browsermenü „App installieren“ oder „Zum Startbildschirm hinzufügen“, sofern angeboten.</p><p>iPhone/iPad: Öffne Steuerfux in Safari. Wähle „Teilen“ → „Zum Home-Bildschirm“ → „Hinzufügen“.</p><p>Die verfügbaren Schritte hängen von Browser und Gerät ab. Die Installation benötigt eine Internetverbindung.</p></div></details>{signOut}
    </dialog> : null}
    <aside className="hidden h-full w-full flex-col gap-4 rounded-[2rem] border border-slate-200 bg-slate-50/90 p-4 shadow-panel dark:bg-slate-950/90 lg:flex">
      <div className="rounded-[1.6rem] bg-[linear-gradient(135deg,#0f172a_0%,#1e3a8a_100%)] p-5 text-white"><p className="text-xs uppercase tracking-widest text-slate-300">Privater Bereich</p><h1 className="mt-2 text-xl font-semibold">{appName}</h1><p className="mt-2 text-sm leading-6 text-slate-300">Einfach, klar und nur für deine eigenen Buchhaltungsdaten.</p></div>
      <nav aria-label="Hauptnavigation" className="grid gap-2">{primaryItems.map(navLink)}<details open={secondaryActive || undefined}><summary className="cursor-pointer rounded-2xl px-4 py-3 text-sm font-medium text-slate-700">Mehr</summary><div className="grid gap-1 p-2">{secondaryItems.map(navLink)}</div></details></nav>{selector}<div className="mt-auto">{signOut}</div>
    </aside>
  </>;
}
