import { InvoiceModule } from "@/components/invoices/invoice-module";
import { PageHeader } from "@/components/layout/page-header";
import { getInvoiceModuleData } from "@/lib/invoice-data";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormFeedback } from "@/components/forms/form-feedback";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Rechnungen" };

export default async function InvoicesPage({
  searchParams
}: {
  searchParams?: Promise<{ edit?: string; neu?: string; gespeichert?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  if (resolvedSearchParams?.edit) redirect(`/rechnungen/neu?edit=${encodeURIComponent(resolvedSearchParams.edit)}`);
  if (resolvedSearchParams?.neu === "1") redirect("/rechnungen/neu");
  const data = await getInvoiceModuleData();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rechnungen"
        description="Offene Forderungen, überfällige und bezahlte Rechnungen verwalten und Zahlungseingänge erfassen."
        actions={data.activeBuchhaltung?.status === "aktiv" ? <Link href="/rechnungen/neu"><Button type="button">Neue Rechnung</Button></Link> : null}
      />
      <p className="text-sm text-slate-600 sm:hidden">Rechnungen verwalten und Zahlungseingänge erfassen.</p>
      {resolvedSearchParams?.gespeichert === "1" ? <FormFeedback success="Entwurf gespeichert" error={null} /> : null}
      <InvoiceModule
        key={data.activeBuchhaltung?.id}
        activeBuchhaltung={data.activeBuchhaltung}
        customers={data.customers}
        invoices={data.invoices}
        invoiceSettings={data.invoiceSettings}
        bankAccounts={data.bankAccounts}
      />
    </div>
  );
}
