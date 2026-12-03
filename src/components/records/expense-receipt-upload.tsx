"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { attachExpenseReceipt } from "@/app/actions/finance";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/forms/form-feedback";

export function ExpenseReceiptUpload({ id, bookId }: { id: string; bookId: string }) {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return <form className="space-y-4" onSubmit={async (event) => {
    event.preventDefault(); if (busy.current || done) return;
    if (!navigator.onLine) { setError("Keine Internetverbindung. Der Beleg wurde nicht gespeichert."); return; }
    const data = new FormData(event.currentTarget); data.set("id", id); data.set("buchhaltung_id", bookId);
    busy.current = true; setPending(true); setError(null);
    try { const result = await attachExpenseReceipt(data); if (result.error) setError(result.error); else { setDone(true); router.refresh(); } }
    catch { setDone(true); setError("Keine eindeutige Uploadbestätigung. Bitte die Belegliste neu laden, bevor du erneut hochlädst."); }
    finally { busy.current = false; setPending(false); }
  }}><Field label="Beleg hinzufügen" hint="PDF, JPEG, PNG oder HEIC; höchstens 6 MB."><Input name="receipt_file" type="file" accept="application/pdf,image/jpeg,image/png,image/heic,image/heif,.heic,.heif" required disabled={pending || done} /></Field><div aria-live="polite"><FormFeedback error={error} success={done && !error ? "Beleg gespeichert" : null} /></div><Button disabled={pending || done}>{pending ? "Beleg wird hochgeladen …" : "Beleg hochladen"}</Button></form>;
}
