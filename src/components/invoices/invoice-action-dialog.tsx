"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Native modal top layer keeps longer workflows out of the floating action list. */
export function InvoiceActionDialog({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  return <>
    <button type="button" ref={trigger} className="min-h-12 rounded-xl px-4 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 focus:ring-2 focus:ring-brand-500" onClick={() => setOpen(true)}>{label}</button>
    {open ? <dialog ref={dialog} aria-label={label} onCancel={(event) => { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }}
      onKeyDown={(event) => event.stopPropagation()}
      className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/50">
      <div className="mb-4 flex items-start justify-between gap-4"><h2 className="text-xl font-semibold">{label}</h2><Button type="button" variant="ghost" className="!w-auto" onClick={() => { setOpen(false); trigger.current?.focus(); }}>Schließen</Button></div>
      {children}
    </dialog> : null}
  </>;
}
