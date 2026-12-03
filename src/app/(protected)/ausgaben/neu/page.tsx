import { ExpenseForm } from "@/components/forms/expense-form";
import { EntryHeader } from "@/components/layout/entry-header";
import { ReadOnlyNotice } from "@/components/layout/read-only-notice";
import { getAccountingContext } from "@/lib/data";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Neue Ausgabe" };
export default async function NewExpensePage() {
  const { settings, activeBuchhaltung } = await getAccountingContext();
  return <div className="space-y-6"><EntryHeader title="Neue Ausgabe" description="Erfasse deine Ausgabe und füge bei Bedarf einen Beleg hinzu." backHref="/ausgaben" backLabel="Zurück zu Ausgaben" book={activeBuchhaltung} />
    {!activeBuchhaltung || activeBuchhaltung.status === "abgeschlossen" ? <ReadOnlyNotice /> : <ExpenseForm key={activeBuchhaltung.id}
      bookId={activeBuchhaltung.id} fallbackRate={settings?.default_manual_chf_eur_rate ?? 1} reportingCurrency={activeBuchhaltung.reporting_currency}
      defaultCurrency={activeBuchhaltung.reporting_currency} defaultTaxMode={settings?.default_tax_mode ?? "BRUTTO"} businessCountry={activeBuchhaltung.country} showAdvisorDetails={Boolean(settings?.steuerberater_view)} />}
  </div>;
}
