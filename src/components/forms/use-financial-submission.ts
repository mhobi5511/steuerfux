"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { checkFinancialEntry } from "@/app/actions/finance";

export type FinancialResult = { success?: string; error?: string; recordId?: string; recoveryRequired?: boolean };

/** No form values or files are stored offline; only an opaque request ID. */
export function useFinancialSubmission({ kind, bookId, existingId, overview, action }: { kind: string; bookId: string; existingId?: string; overview: string; action: (data: FormData) => Promise<FinancialResult> }) {
  const router = useRouter();
  const busy = useRef(false);
  const operation = useRef<string | null>(null);
  const storageKey = `steuerfux-pending:${kind}:${bookId}:${existingId ?? "new"}`;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [recoveryId, setRecoveryId] = useState<string | null>(null);
  useEffect(() => { try { setRecoveryId(sessionStorage.getItem(storageKey)); } catch { /* In-memory guard remains active. */ } }, [storageKey]);
  async function submit(data: FormData) {
    if (busy.current || recoveryId) return;
    if (!navigator.onLine) { setError("Keine Internetverbindung. Die Eingaben bleiben erhalten; es wurde nichts offline gespeichert."); return; }
    busy.current = true; setPending(true); setError(null); setSuccess(null);
    try {
      operation.current ??= crypto.randomUUID();
      data.set("request_record_id", operation.current); data.set("buchhaltung_id", bookId);
      try { sessionStorage.setItem(storageKey, operation.current); } catch { /* Stable request ID still prevents duplicate inserts. */ }
      const result = await action(data);
      if ((result.recordId && result.error) || result.recoveryRequired) {
        setRecoveryId(result.recordId ?? existingId ?? operation.current); setError(result.error ?? "Bitte prüfe den gespeicherten Eintrag."); setSuccess(result.success ?? null); return;
      }
      if (result.error) { setError(result.error); try { sessionStorage.removeItem(storageKey); } catch { /* no-op */ } return; }
      if (!result.success) throw new Error("Keine Speicherbestätigung");
      try { sessionStorage.removeItem(storageKey); } catch { /* no-op */ }
      setRecoveryId(result.recordId ?? existingId ?? operation.current);
      const date = String(data.get(kind === "expense" ? "payment_date" : "start_at") ?? "");
      router.push(`${overview}?gespeichert=1&month=${Number(date.slice(5,7)) || "all"}`); router.refresh();
    } catch {
      setRecoveryId(existingId ?? operation.current);
      setError("Keine eindeutige Speicherbestätigung erhalten. Prüfe zuerst die Übersicht. Die Eingaben bleiben erhalten; dieselbe Buchung wird nicht erneut angelegt.");
    } finally { busy.current = false; setPending(false); }
  }
  async function resolvePending() {
    if (busy.current || !recoveryId || !navigator.onLine) return;
    busy.current = true; setPending(true);
    try {
      const data = new FormData(); data.set("kind", kind); data.set("id", recoveryId); data.set("buchhaltung_id", bookId);
      const result = await checkFinancialEntry(data);
      if (result.error) { setError(result.error); return; }
      try { sessionStorage.removeItem(storageKey); } catch { /* no-op */ }
      if (result.found) { setError("Der Eintrag wurde gefunden. Bitte prüfe ihn über die Übersicht. Danach kannst du eine weitere Erfassung beginnen."); }
      else {
        // Even if the original request commits late, the same primary key
        // prevents this retry from creating another expense or trip.
        operation.current = recoveryId; setRecoveryId(null);
        setError("Bisher wurde kein Eintrag gefunden. Du kannst dieselbe Anfrage erneut senden; ihre Kennung bleibt unverändert.");
      }
    } catch { setError("Der Speicherstatus konnte nicht geprüft werden. Bitte später erneut versuchen."); }
    finally { busy.current = false; setPending(false); }
  }
  return { submit, pending, error, success, recoveryId, resolvePending, setError, setSuccess };
}
