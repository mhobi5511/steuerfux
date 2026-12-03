"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ActionPopover } from "@/components/ui/action-popover";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { filterRecords, type SearchableRecord } from "@/lib/record-filters";

export type OverviewRecord = SearchableRecord & { id: string; title: string; subtitle: string; amount: string; fields: { label: string; value: string }[]; actions: ReactNode };

export function RecordOverview({ records, initialMonth, emptyText, categories = false }: { records: OverviewRecord[]; initialMonth: string; emptyText: string; categories?: boolean }) {
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState(initialMonth);
  const [category, setCategory] = useState("");
  const categoryOptions = useMemo(() => [...new Set(records.map((record) => record.category).filter((value): value is string => Boolean(value)))].sort((a,b) => a.localeCompare(b, "de")), [records]);
  const filtered = useMemo(() => filterRecords(records, search, month, category), [records, search, month, category]);
  return <section className="min-w-0 space-y-5">
    <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3"><Field label="Suchen"><Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Beschreibung, Anlass oder Route" /></Field><Field label="Monat"><Select value={month} onChange={(event) => setMonth(event.target.value)}><option value="all">Alle Monate</option>{Array.from({ length: 12 }, (_, index) => <option key={index} value={String(index + 1)}>{new Intl.DateTimeFormat("de", { month: "long" }).format(new Date(2026, index, 1))}</option>)}</Select></Field>{categories ? <Field label="Kategorie"><Select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Alle Kategorien</option>{categoryOptions.map((value) => <option key={value}>{value}</option>)}</Select></Field> : null}</div>
    <p aria-live="polite" className="text-sm text-slate-500">{filtered.length} {filtered.length === 1 ? "Eintrag" : "Einträge"}</p>
    {filtered.length ? <>
      <div className="grid min-w-0 gap-3 md:hidden">{filtered.map((record) => <article key={record.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="break-words font-semibold text-slate-950">{record.title}</h2><p className="mt-1 break-words text-sm text-slate-600">{record.subtitle}</p></div><ActionPopover>{record.actions}</ActionPopover></div><p className="mt-4 break-words text-xl font-semibold text-slate-950">{record.amount}</p><dl className="mt-4 grid grid-cols-2 gap-3 text-sm">{record.fields.map((field) => <div key={field.label} className="min-w-0"><dt className="text-xs text-slate-500">{field.label}</dt><dd className="mt-1 break-words text-slate-900">{field.value}</dd></div>)}</dl></article>)}</div>
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white md:block"><table className="w-full min-w-[740px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-4">Beschreibung</th><th className="p-4">Betrag</th>{filtered[0].fields.map((field) => <th key={field.label} className="p-4">{field.label}</th>)}<th className="p-4"><span className="sr-only">Aktionen</span></th></tr></thead><tbody>{filtered.map((record) => <tr key={record.id} className="border-t border-slate-200 align-top"><td className="max-w-xs p-4"><p className="break-words font-medium text-slate-950">{record.title}</p><p className="mt-1 break-words text-xs text-slate-500">{record.subtitle}</p></td><td className="p-4 font-semibold text-slate-950">{record.amount}</td>{record.fields.map((field) => <td key={field.label} className="p-4 text-slate-700">{field.value}</td>)}<td className="p-3"><ActionPopover>{record.actions}</ActionPopover></td></tr>)}</tbody></table></div>
    </> : <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm leading-6 text-slate-600">{records.length ? "Keine Einträge für diese Suche und Filter gefunden." : emptyText}</div>}
  </section>;
}
