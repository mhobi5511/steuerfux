import { InvoiceModule } from "@/components/invoices/invoice-module";
import { getInvoiceModuleData } from "@/lib/invoice-data";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Neue Rechnung" };

export default async function NewInvoicePage({ searchParams }: { searchParams?: Promise<{ edit?: string }> }) {
  const params = await searchParams;
  const data = await getInvoiceModuleData();
  return <InvoiceModule
    key={`${data.activeBuchhaltung?.id}:${params?.edit ?? "new"}`}
    activeBuchhaltung={data.activeBuchhaltung}
    customers={data.customers}
    invoices={data.invoices}
    invoiceSettings={data.invoiceSettings}
    bankAccounts={data.bankAccounts}
    editId={params?.edit}
    create
  />;
}
