import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { Buchhaltung } from "@/lib/db-types";

export function EntryHeader({ title, description, backHref, backLabel, book }: { title: string; description: string; backHref: string; backLabel: string; book: Buchhaltung | null }) {
  return <header className="space-y-4"><Link href={backHref} className="inline-flex min-h-12 items-center gap-2 text-sm font-medium text-slate-600"><ArrowLeft aria-hidden="true" className="h-4 w-4" />{backLabel}</Link><div><h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{title}</h1><p className="mt-2 text-sm leading-6 text-slate-600">{description}</p></div><p className="inline-flex max-w-full flex-wrap gap-x-2 rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-700"><span>Buchhaltung:</span><strong>{book?.name ?? "Keine ausgewählt"}</strong>{book ? <span>· {book.country} · {book.reporting_currency}</span> : null}</p></header>;
}
