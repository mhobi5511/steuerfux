import Link from "next/link";
import { deleteExpense } from "@/app/actions/finance";
import { PageHeader } from "@/components/layout/page-header";
import { ReadOnlyNotice } from "@/components/layout/read-only-notice";
import { getSelectedMonth } from "@/components/records/month-filter";
import { RecordOverview } from "@/components/records/record-overview";
import { DeleteButton } from "@/components/records/delete-button";
import { ReceiptLink } from "@/components/records/receipt-link";
import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { getModuleData } from "@/lib/data";
import type { Receipt } from "@/lib/db-types";
import { formatCurrency, formatDate } from "@/lib/utils";
import { redirect } from "next/navigation";

export default async function ExpensesPage({ searchParams }: { searchParams?: Promise<{ month?: string; gespeichert?: string; neu?: string; edit?: string }> }) {
  const params = await searchParams;
  if (params?.neu === "1") redirect("/ausgaben/neu");
  if (params?.edit) redirect(`/ausgaben/${encodeURIComponent(params.edit)}`);
  const { expenses, settings, activeBuchhaltung, businessYear } = await getModuleData(undefined, ["expenses"]);
  const currency = activeBuchhaltung?.reporting_currency ?? settings?.reporting_currency ?? "EUR";
  const readOnly = !activeBuchhaltung || activeBuchhaltung.status === "abgeschlossen";
  return <div className="space-y-6"><PageHeader title="Ausgaben" description={`Ausgaben und Belege für ${businessYear} im Blick behalten.`} actions={!readOnly ? <Link href="/ausgaben/neu"><Button>Neue Ausgabe</Button></Link> : null} />
    {readOnly ? <ReadOnlyNotice /> : null}{params?.gespeichert === "1" ? <FormFeedback success="Ausgabe gespeichert" error={null} /> : null}
    <RecordOverview key={activeBuchhaltung?.id} initialMonth={getSelectedMonth(params?.month)} categories emptyText="Noch keine Ausgaben erfasst. Über „Neue Ausgabe“ kannst du die erste Ausgabe hinzufügen."
      records={expenses.map((expense) => ({ id: expense.id, date: expense.payment_date || expense.expense_date, category: expense.category,
        title: expense.description, subtitle: expense.category, searchText: `${expense.description} ${expense.category} ${expense.note ?? ""}`,
        amount: formatCurrency(expense.original_amount, expense.currency), fields: [
          { label: "Zahlungsdatum", value: formatDate(expense.payment_date || expense.expense_date) },
          { label: "Effektive Kosten", value: formatCurrency(expense.effective_amount_reporting ?? expense.amount_reporting, currency) },
          { label: "Kundenbeteiligung", value: formatCurrency(expense.client_share_amount_reporting ?? 0, currency) },
          { label: "Beleg", value: expense.receipts?.length ? "Vorhanden" : "Fehlt" }
        ], actions: <><Link href={`/ausgaben/${expense.id}`} className="flex min-h-12 items-center rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100">Ansehen</Link>{(expense.receipts as Receipt[] | undefined)?.map((receipt) => <ReceiptLink key={receipt.id} receiptId={receipt.id} />)}{!readOnly ? <DeleteButton id={expense.id} action={deleteExpense} label="Ausgabe" /> : null}</>
      }))} />
  </div>;
}
