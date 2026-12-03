import { notFound } from "next/navigation";
import { getAccountingContext } from "@/lib/data";
import { EntryHeader } from "@/components/layout/entry-header";
import { ExpenseReceiptUpload } from "@/components/records/expense-receipt-upload";
import { ReceiptLink } from "@/components/records/receipt-link";
import { Card } from "@/components/ui/card";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Expense } from "@/lib/db-types";

export default async function ExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user, activeBuchhaltung } = await getAccountingContext();
  if (!activeBuchhaltung) notFound();
  const { data, error } = await supabase.from("expenses").select("*, receipts(*)").eq("id", id).eq("user_id", user.id).eq("buchhaltung_id", activeBuchhaltung.id).maybeSingle();
  if (error) throw new Error("Die Ausgabe konnte nicht geladen werden.");
  if (!data) notFound();
  const expense = data as Expense;
  return <div className="space-y-6"><EntryHeader title="Ausgabe ansehen" description="Gespeicherte Buchungsdaten und Belege." backHref="/ausgaben" backLabel="Zurück zu Ausgaben" book={activeBuchhaltung} /><Card className="space-y-5"><h2 className="break-words text-xl font-semibold text-slate-950">{expense.description}</h2><p className="text-3xl font-semibold text-slate-950">{formatCurrency(expense.original_amount, expense.currency)}</p><dl className="grid gap-5 text-sm sm:grid-cols-2">{[
    ["Zahlungsdatum", formatDate(expense.payment_date || expense.expense_date)], ["Kategorie", expense.category],
    ["Berichtswährung", formatCurrency(expense.amount_reporting, expense.reporting_currency)],
    ["Absetzbarer Anteil", `${expense.deductible_percentage} %`],
    ["Kundenbeteiligung", formatCurrency(expense.client_share_amount_reporting ?? 0, expense.reporting_currency)],
    ["Steuerlich absetzbar", formatCurrency(expense.effective_deductible_amount_reporting ?? expense.deductible_amount_reporting, expense.reporting_currency)],
    ["Abschreibung", expense.is_depreciable ? "Ja" : "Nein"], ["Notiz", expense.note || "–"]
  ].map(([label,value]) => <div key={label} className="min-w-0"><dt className="text-slate-500">{label}</dt><dd className="mt-1 break-words text-slate-900">{value}</dd></div>)}</dl></Card><Card className="space-y-4"><h2 className="text-lg font-semibold text-slate-950">Belege</h2>{expense.receipts?.length ? expense.receipts.map((receipt) => <ReceiptLink key={receipt.id} receiptId={receipt.id} />) : <p className="text-sm text-slate-600">Noch kein Beleg vorhanden.</p>}{activeBuchhaltung.status === "aktiv" ? <ExpenseReceiptUpload key={id} id={id} bookId={activeBuchhaltung.id} /> : null}</Card></div>;
}
