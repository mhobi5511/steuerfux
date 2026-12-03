"use client";

import Link from "next/link";
import { InvoiceActionDialog } from "@/components/invoices/invoice-action-dialog";
import { InvoicePaymentForm } from "@/components/invoices/invoice-payment-form";
import { reconcileInvoice, paymentStatusLabel } from "@/lib/invoice-accounting";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ActionPopover } from "@/components/ui/action-popover";
import { completeInvoiceCreation, type InvoiceCreationResult } from "@/lib/invoice-creation";
import { ArrowLeft, ChevronDown, Plus } from "lucide-react";
import {
  cancelInvoice,
  duplicateInvoice,
  issueInvoice,
  saveInvoiceDraft,
  sendInvoiceEmail
} from "@/app/actions/invoices";
import { FormFeedback } from "@/components/forms/form-feedback";
import { InvoicePdfActions } from "@/components/invoices/invoice-pdf-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  calculateDueDate,
  calculateInvoiceItem,
  formatCents
} from "@/lib/invoice-utils";
import {
  getVatExemptionLabel,
  getVatExemptionSentence
} from "@/lib/invoice-tax";
import { getInvoiceNoticeTexts, normalizeInvoiceLegalNotices } from "@/lib/invoice-notices";
import {
  groupInvoicesForOverview,
  type InvoiceOverviewGroup
} from "@/lib/invoice-overview";
import type {
  BankAccount,
  Buchhaltung,
  CurrencyCode,
  Customer,
  Invoice,
  InvoiceSettings
} from "@/lib/db-types";
import { cn, formatDate } from "@/lib/utils";

type DraftItem = {
  title: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  vatRate: number;
};

const emptyItem: DraftItem = {
  title: "",
  description: "",
  quantity: 1,
  unit: "Stk.",
  unitPrice: 0,
  vatRate: 0
};

function snapshotValue(snapshot: Record<string, unknown> | null | undefined, key: string) {
  return typeof snapshot?.[key] === "string" ? String(snapshot[key]) : "";
}

function sectionTotal(invoices: Invoice[], group: InvoiceOverviewGroup) {
  const totals = new Map<string, number>();
  for (const invoice of invoices) {
    const state = reconcileInvoice(invoice);
    const cents = group === "open" || group === "overdue"
      ? state.remainingCents
      : group === "paid"
        ? state.receivedCents
        : invoice.gross_total_cents;
    totals.set(invoice.currency, (totals.get(invoice.currency) ?? 0) + cents);
  }
  return [...totals.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([currency, cents]) => formatCents(cents, currency as CurrencyCode))
    .join(" · ");
}

function InvoiceStatusBadge({ group, status }: { group: InvoiceOverviewGroup; status: Invoice["status"] }) {
  const label = group === "overdue"
    ? "Überfällig"
    : group === "open"
      ? paymentStatusLabel(status)
      : group === "paid"
        ? "Bezahlt"
        : group === "cancelled"
          ? "Storniert"
          : "Entwurf";

  return (
    <span className={cn(
      "inline-flex shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold",
      group === "overdue" && "border-rose-200 bg-rose-50 text-rose-700",
      group === "open" && "border-amber-200 bg-amber-50 text-amber-700",
      group === "paid" && "border-emerald-200 bg-emerald-50 text-emerald-700",
      (group === "draft" || group === "cancelled") && "border-slate-200 bg-slate-100 text-slate-700"
    )}>
      {label}
    </span>
  );
}

function InvoiceSection({
  title,
  invoices,
  group,
  emptyText,
  totalLabel,
  defaultOpen,
  renderActions
}: {
  title: string;
  invoices: Invoice[];
  group: InvoiceOverviewGroup;
  emptyText: string;
  totalLabel: string;
  defaultOpen: boolean;
  renderActions: (invoice: Invoice) => ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const total = sectionTotal(invoices, group);
  const contentId = `invoice-section-${group}`;

  return (
    <Card className={cn("overflow-hidden p-0 sm:p-0", group === "overdue" && "border-rose-200")}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-4 rounded-[1.75rem] px-4 py-4 text-left transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-500 sm:px-5"
      >
        <span className="min-w-0">
          <span className="block font-semibold text-slate-950">{title} ({invoices.length})</span>
          {total ? <span className="mt-1 block text-sm text-slate-600">{totalLabel}: {total}</span> : null}
        </span>
        <ChevronDown aria-hidden="true" className={cn("h-5 w-5 shrink-0 text-slate-500 transition-transform", open && "rotate-180")} />
      </button>

      {open ? (
        <div id={contentId} className="border-t border-slate-200">
          <div className="grid gap-3 p-4 md:hidden">
            {invoices.map((invoice) => {
              const state = reconcileInvoice(invoice);
              return (
                <article key={invoice.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:bg-slate-900">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-950">{invoice.invoice_number ?? "Entwurf"}</p>
                      <p className="mt-1 truncate text-sm text-slate-600">{snapshotValue(invoice.customer_snapshot, "company_name")}</p>
                    </div>
                    <InvoiceStatusBadge group={group} status={state.status} />
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-2 text-sm min-[390px]:grid-cols-3">
                    <div className="rounded-lg bg-slate-50 p-2"><dt className="text-slate-500">Betrag</dt><dd className="mt-1 break-words font-medium text-slate-950">{formatCents(invoice.gross_total_cents, invoice.currency)}</dd></div>
                    <div className="rounded-lg bg-slate-50 p-2"><dt className="text-slate-500">Bezahlt</dt><dd className="mt-1 break-words font-medium text-slate-950">{formatCents(state.receivedCents, invoice.currency)}</dd></div>
                    <div className="rounded-lg bg-slate-50 p-2"><dt className="text-slate-500">Offen</dt><dd className="mt-1 break-words font-medium text-slate-950">{formatCents(state.remainingCents, invoice.currency)}</dd></div>
                  </dl>
                  <p className={cn("mt-3 text-sm text-slate-500", group === "overdue" && "font-medium text-rose-700")}>
                    Fällig: {formatDate(invoice.due_date)}{group === "overdue" ? " · Überfällig" : ""}
                  </p>
                  {state.feeCents > 0 ? <p className="mt-1 text-xs text-slate-500">Ausgleich: {formatCents(state.feeCents, invoice.currency)}</p> : null}
                  {state.overpaidCents > 0 ? <p className="mt-1 text-xs text-amber-700">Überzahlung: {formatCents(state.overpaidCents, invoice.currency)}</p> : null}
                  {state.legacy ? <p className="mt-1 text-xs text-amber-700">Altbestand: Abstimmung erforderlich</p> : null}
                  <div className="mt-4">{renderActions(invoice)}</div>
                </article>
              );
            })}
            {invoices.length === 0 ? <p className="py-4 text-sm text-slate-500">{emptyText}</p> : null}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-3">Rechnungsnummer</th>
                  <th className="px-3 py-3">Empfänger</th>
                  <th className="px-3 py-3">Ausgestellt</th>
                  <th className="px-3 py-3">Fälligkeit</th>
                  <th className="px-3 py-3">Betrag</th>
                  <th className="px-3 py-3">Bezahlt</th>
                  <th className="px-3 py-3">Offen</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Aktion</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => {
                  const state = reconcileInvoice(invoice);
                  return (
                    <tr key={invoice.id} className="border-t border-line align-top">
                      <td className="px-3 py-3 font-medium text-slate-950">{invoice.invoice_number ?? "Entwurf"}</td>
                      <td className="px-3 py-3">{snapshotValue(invoice.customer_snapshot, "company_name")}</td>
                      <td className="px-3 py-3">{formatDate(invoice.issue_date)}</td>
                      <td className={cn("px-3 py-3", group === "overdue" && "font-semibold text-rose-700")}>{formatDate(invoice.due_date)}</td>
                      <td className="px-3 py-3">{formatCents(invoice.gross_total_cents, invoice.currency)}</td>
                      <td className="px-3 py-3">{formatCents(state.receivedCents, invoice.currency)}</td>
                      <td className="px-3 py-3 font-medium">{formatCents(state.remainingCents, invoice.currency)}</td>
                      <td className="px-3 py-3"><InvoiceStatusBadge group={group} status={state.status} />{state.legacy ? <p className="mt-2 text-xs text-amber-700">Altbestand prüfen</p> : null}</td>
                      <td className="px-3 py-3">{renderActions(invoice)}</td>
                    </tr>
                  );
                })}
                {invoices.length === 0 ? <tr><td colSpan={9} className="px-3 py-6 text-slate-500">{emptyText}</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

export function InvoiceModule({
  activeBuchhaltung,
  customers,
  invoices,
  invoiceSettings,
  bankAccounts,
  editId,
  create = false
}: {
  activeBuchhaltung: Buchhaltung | null;
  customers: Customer[];
  invoices: Invoice[];
  invoiceSettings: InvoiceSettings | null;
  bankAccounts: BankAccount[];
  editId?: string;
  create?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const operationId = useRef<string | null>(null);
  const savedDraftId = useRef<string | null>(null);
  const [savedForIssue, setSavedForIssue] = useState<string | null>(null);
  const [recoveryId, setRecoveryId] = useState<string | null>(null);
  const [issuedId, setIssuedId] = useState<string | null>(null);
  const [issuedNumber, setIssuedNumber] = useState<string | null>(null);
  const [editRecipient, setEditRecipient] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const storageKey = "invoice-creation:" + activeBuchhaltung?.id + ":" + (editId ?? "new");
  useEffect(() => {
    try { const previous = sessionStorage.getItem(storageKey); if (previous) setRecoveryId(previous); }
    catch { /* In-memory operation ID still protects this view. */ }
  }, [storageKey]);
  const [message, setMessage] = useState<{ success: string | null; error: string | null }>({
    success: null,
    error: null
  });
  const editing = invoices.find((invoice) => invoice.id === editId) ?? null;
  const editor = Boolean(create || editId);
  const invalidEdit = Boolean(editId && (!editing || editing.status !== "Entwurf"));
  const readOnly = activeBuchhaltung?.status === "abgeschlossen";
  const defaultCurrency = activeBuchhaltung?.reporting_currency ?? "EUR";
  const fallbackBankId = (targetCurrency: CurrencyCode) =>
    bankAccounts.find((bank) => bank.currency === targetCurrency && bank.is_default)?.id
    ?? bankAccounts[0]?.id
    ?? "";
  const [currency, setCurrency] = useState<CurrencyCode>((editing?.currency ?? defaultCurrency) as CurrencyCode);
  const [bankAccountId, setBankAccountId] = useState(editing?.bank_account_id ?? fallbackBankId((editing?.currency ?? defaultCurrency) as CurrencyCode));
  const [paymentTerm, setPaymentTerm] = useState(editing?.payment_term ?? invoiceSettings?.default_payment_term ?? "1 Monat");
  const [issueDate, setIssueDate] = useState(editing?.issue_date ?? new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date()));
  const [customDueDate, setCustomDueDate] = useState(editing?.due_date ?? "");
  const [kleinunternehmer, setKleinunternehmer] = useState(
    editing?.kleinunternehmer ?? Boolean(invoiceSettings?.default_kleinunternehmer)
  );
  const [legalNotices, setLegalNotices] = useState(() => normalizeInvoiceLegalNotices(
    editing?.legal_notices ?? invoiceSettings?.default_legal_notices
  ));
  const [paymentQrEnabled, setPaymentQrEnabled] = useState(
    typeof editing?.qr_payment_snapshot?.generated_enabled === "boolean"
      ? Boolean(editing.qr_payment_snapshot.generated_enabled)
      : Boolean(invoiceSettings?.default_payment_qr_enabled)
  );
  const [useUploadedQr, setUseUploadedQr] = useState(
    typeof editing?.qr_payment_snapshot?.use_uploaded_qr === "boolean"
      ? Boolean(editing.qr_payment_snapshot.use_uploaded_qr)
      : Boolean(invoiceSettings?.default_use_uploaded_qr)
  );
  const [selectedCustomerId, setSelectedCustomerId] = useState(editing?.customer_id ?? "");
  const [items, setItems] = useState<DraftItem[]>(
    editing?.items?.length
      ? [...editing.items]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((item) => ({
            title: item.title,
            description: item.description ?? "",
            quantity: Number(item.quantity),
            unit: item.unit ?? "",
            unitPrice: item.unit_price_cents / 100,
            vatRate: Number(item.vat_rate)
          }))
      : [{ ...emptyItem }]
  );

  const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId);
  const selectedBankAccount = bankAccounts.find((bank) => bank.id === bankAccountId) ?? null;
  const recipientCollapsed = selectedCustomer && !editRecipient && [selectedCustomer.company_name, selectedCustomer.street, selectedCustomer.postal_code, selectedCustomer.city, selectedCustomer.country, selectedCustomer.email].every(Boolean);
  const senderComplete = invoiceSettings && [invoiceSettings.sender_name, invoiceSettings.sender_street, invoiceSettings.sender_postal_code, invoiceSettings.sender_city, invoiceSettings.sender_country, invoiceSettings.sender_email].every(Boolean);
  const customerFieldKey = selectedCustomerId || editing?.id || "new";
  const recipientValue = (key: string) => selectedCustomer ? String(selectedCustomer[key as keyof Customer] ?? "") : snapshotValue(editing?.customer_snapshot, key);
  const vatExemptionLabel = getVatExemptionLabel(activeBuchhaltung?.country ?? "Deutschland");
  const vatExemptionSentence = getVatExemptionSentence(activeBuchhaltung?.country ?? "Deutschland");
  const dueDate = calculateDueDate(issueDate, paymentTerm, customDueDate);
  const totals = useMemo(() => {
    return items.reduce(
      (sum, item) => {
        const calculated = calculateInvoiceItem({
          ...item,
          currency,
          vatRate: kleinunternehmer ? 0 : item.vatRate
        });
        return {
          net: sum.net + calculated.netAmountCents,
          vat: sum.vat + calculated.vatAmountCents,
          gross: sum.gross + calculated.grossAmountCents
        };
      },
      { net: 0, vat: 0, gross: 0 }
    );
  }, [currency, items, kleinunternehmer]);
  const hasPaymentBank = Boolean(selectedBankAccount?.account_holder && selectedBankAccount.iban);
  const usesUploadedPaymentQr = Boolean(useUploadedQr && selectedBankAccount?.qr_storage_path);
  const isSwissBook = activeBuchhaltung?.country === "Schweiz";
  const hasSwissCreditorAddress = Boolean(
    (selectedBankAccount?.swiss_qr_street || invoiceSettings?.sender_street)
      && (selectedBankAccount?.swiss_qr_postal_code || invoiceSettings?.sender_postal_code)
      && (selectedBankAccount?.swiss_qr_city || invoiceSettings?.sender_city)
      && (selectedBankAccount?.swiss_qr_country || invoiceSettings?.sender_country)
  );
  const swissQrWarning = !isSwissBook
    ? null
    : !hasPaymentBank
      ? "Swiss QR kann nicht erstellt werden, weil die IBAN fehlt."
      : selectedBankAccount?.qr_iban
        ? "Für die QR-IBAN fehlt noch eine gültige QR-Referenz. Bis dahin wird bei Bedarf der Fallback-QR verwendet."
        : !hasSwissCreditorAddress
          ? "Swiss QR kann nicht erstellt werden, weil die Unternehmensadresse unvollständig ist."
          : null;
  const usesAutomaticPaymentQr = Boolean(
    isSwissBook
      ? hasPaymentBank && hasSwissCreditorAddress && !selectedBankAccount?.qr_iban
      : paymentQrEnabled && currency === "EUR" && hasPaymentBank
  );

  const [search, setSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const normalizedSearch = search.trim().toLocaleLowerCase("de");
  const searchedInvoices = useMemo(() => invoices.filter((invoice) =>
    `${invoice.invoice_number ?? ""} ${snapshotValue(invoice.customer_snapshot, "company_name")}`
      .toLocaleLowerCase("de")
      .includes(normalizedSearch)
  ), [invoices, normalizedSearch]);
  const allGroups = useMemo(() => groupInvoicesForOverview(invoices), [invoices]);
  const groupedInvoices = useMemo(() => groupInvoicesForOverview(searchedInvoices), [searchedInvoices]);
  const customerLastUsed = new Map<string, string>();
  invoices.forEach((invoice) => {
    if (invoice.customer_id) customerLastUsed.set(invoice.customer_id, [customerLastUsed.get(invoice.customer_id) ?? "", invoice.issue_date].sort().at(-1) ?? "");
  });
  const matchingCustomers = customers
    .filter((customer) => customer.id === selectedCustomerId || `${customer.company_name} ${customer.email} ${customer.city}`.toLocaleLowerCase().includes(customerSearch.toLocaleLowerCase()))
    .sort((a, b) => {
      const recent = (customerLastUsed.get(b.id) ?? "").localeCompare(customerLastUsed.get(a.id) ?? "");
      return recent || a.company_name.localeCompare(b.company_name, "de");
    });

  function InvoiceActions({ invoice }: { invoice: Invoice }) {
    const state = reconcileInvoice(invoice);
    const canPay = !readOnly && state.remainingCents > 0 && !state.legacy && !["Entwurf", "Storniert"].includes(invoice.status);
    const canCancel = !readOnly && state.receivedCents === 0 && state.feeCents === 0 && !state.legacy && ["Entwurf", "Ausgestellt", "Versendet"].includes(invoice.status);
    return (
      <div className="flex flex-wrap items-center gap-2">
        {invoice.status === "Entwurf" && !readOnly ? (
          <Link href={`/rechnungen/neu?edit=${invoice.id}`}><Button type="button" variant="secondary">Bearbeiten</Button></Link>
        ) : (
          <InvoicePdfActions invoiceId={invoice.id} invoiceNumber={invoice.invoice_number} recipientName={snapshotValue(invoice.customer_snapshot, "company_name")} showDownload={false} previewLabel="Ansehen" />
        )}
        {canPay ? <InvoicePaymentForm invoice={invoice} reportingCurrency={defaultCurrency} /> : null}
        {invoice.status === "Entwurf" && !readOnly ? <form action={submitAction(issueInvoice)}><input name="id" type="hidden" value={invoice.id} /><input name="buchhaltung_id" type="hidden" value={invoice.buchhaltung_id} /><Button type="submit" variant="ghost" disabled={pending || saving}>Rechnung ausstellen</Button></form> : null}
        <ActionPopover>
            <InvoicePdfActions invoiceId={invoice.id} invoiceNumber={invoice.invoice_number} recipientName={snapshotValue(invoice.customer_snapshot, "company_name")} previewLabel="PDF öffnen" />
            {!readOnly ? <form action={submitAction(duplicateInvoice)}><input name="id" type="hidden" value={invoice.id} /><Button type="submit" className="w-full justify-start" variant="ghost">Duplizieren</Button></form> : null}
            {!readOnly && invoice.invoice_number && ["Ausgestellt", "Versendet"].includes(invoice.status) ? <InvoiceActionDialog label={invoice.status === "Versendet" ? "Erneut senden" : "Versenden"}><form action={submitAction(sendInvoiceEmail)} className="mt-2 grid gap-2 border-t border-slate-200 pt-2"><input name="invoice_id" type="hidden" value={invoice.id} /><Input name="to" type="email" defaultValue={snapshotValue(invoice.customer_snapshot, "email")} aria-label="E-Mail-Adresse" /><Input name="subject" defaultValue={`Rechnung ${invoice.invoice_number}`} aria-label="Betreff" /><Textarea name="message" defaultValue={`Guten Tag,\n\nanbei erhalten Sie die Rechnung ${invoice.invoice_number}.\n\nFreundliche Grüße`} aria-label="Nachricht" /><Button type="submit">E-Mail senden</Button></form></InvoiceActionDialog> : null}
            {(invoice.payments?.length ?? 0) > 0 ? <InvoiceActionDialog label="Zahlungen ansehen"><div className="mt-2 space-y-1 border-t border-slate-200 pt-2 text-sm text-slate-700">{[...(invoice.payments ?? [])].sort((a, b) => a.payment_date.localeCompare(b.payment_date)).map((payment) => <p key={payment.id}>{formatDate(payment.payment_date)} · {formatCents(payment.amount_cents, payment.currency)}</p>)}<p className="font-medium">Offen: {formatCents(state.remainingCents, invoice.currency)}</p></div></InvoiceActionDialog> : null}
            {canCancel ? <form action={submitAction(cancelInvoice)} onSubmit={(event) => { if (!window.confirm((invoice.payments?.length || invoice.paid_total_cents > 0) ? "Es bestehen Zahlungen. Die Stornierung ist bis zur buchhalterischen Klärung gesperrt. Es werden keine Einnahmen rückgebucht. Prüfung fortsetzen?" : "Rechnung wirklich stornieren? Die historische Rechnung bleibt erhalten.")) event.preventDefault(); }} className="border-t border-slate-200 pt-1"><input name="buchhaltung_id" type="hidden" value={invoice.buchhaltung_id} /><input name="confirm" type="hidden" value="true" /><input name="id" type="hidden" value={invoice.id} /><Button type="submit" disabled={pending} className="w-full justify-start" variant="ghost">Stornieren</Button></form> : null}
        </ActionPopover>
      </div>
    );
  }

  async function openIssuedPdf(id: string, popup: Window | null = null) {
    try {
      const response = await fetch(`/api/invoices/${encodeURIComponent(id)}/pdf`, { credentials: "same-origin", headers: { Accept: "application/pdf" }, signal: AbortSignal.timeout(45_000) });
      if (!response.ok || !response.headers.get("Content-Type")?.includes("application/pdf")) throw new Error();
      const url = URL.createObjectURL(await response.blob());
      if (popup && !popup.closed) popup.location.replace(url);
      else {
        window.open(url, "_blank", "noopener,noreferrer");
        setMessage({ success: "Rechnung ausgestellt. Das PDF steht zum Öffnen und Herunterladen bereit.", error: null });
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      popup?.close();
      setMessage({ success: "Rechnung ausgestellt. PDF konnte nicht geöffnet werden.", error: null });
    }
  }

  function submitAction(action: (formData: FormData) => Promise<InvoiceCreationResult>) {
    return async (formData: FormData) => {
      if (busy.current) return;
      busy.current = true; setSaving(true);
      let popup: Window | null = null;
      try {
        if (action === issueInvoice) { popup = window.open("about:blank", "_blank"); if (popup) { popup.opener = null; popup.document.body.textContent = "Die Rechnung wird ausgestellt und das PDF vorbereitet …"; } }
        setMessage({ success: null, error: null });
        const result = await action(formData);
        setMessage({ success: result.success ?? null, error: result.error ?? null });
        if (result.error) popup?.close();
        if (action === issueInvoice && result.success && result.invoiceId) {
          setIssuedId(result.invoiceId);
          setIssuedNumber(result.invoiceNumber ?? null);
          await openIssuedPdf(result.invoiceId, popup);
        }
        if (action === duplicateInvoice && result.invoiceId) router.push(`/rechnungen/neu?edit=${result.invoiceId}`);
        startTransition(() => router.refresh());
      } catch { popup?.close(); setMessage({ success: null, error: "Keine eindeutige Bestätigung erhalten. Bitte den Rechnungsstatus prüfen; beim erneuten Ausstellen wird dieselbe Rechnung verwendet." }); }
      finally { busy.current = false; setSaving(false); }
    };
  }

  async function submitEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || recoveryId || issuedId) return;
    const intent = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ?? "draft";
    const form = event.currentTarget;
    const data = new FormData(form);
    if (intent === "issue" && !savedDraftId.current) {
      if (!senderComplete) {
        setMessage({ success: null, error: "Bitte vervollständige zuerst die Ausstellerdaten in den Rechnungseinstellungen." }); return;
      }
      if (totals.gross <= 0) {
        setMessage({ success: null, error: "Bitte mindestens eine Position mit positivem Gesamtbetrag erfassen." });
        const price = form.querySelector<HTMLInputElement>('input[name="unit_price_0"]');
        price?.setCustomValidity("Der Rechnungsbetrag muss größer als null sein."); price?.reportValidity();
        price?.addEventListener("input", () => price.setCustomValidity(""), { once: true }); return;
      }
      if (!hasPaymentBank) {
        setMessage({ success: null, error: "Bitte eine vollständige Bankverbindung wählen." });
        const bank = form.elements.namedItem("bank_account_id") as HTMLSelectElement;
        bank.closest("details")?.setAttribute("open", ""); bank.focus(); return;
      }
    }
    if (intent === "draft" && !String(data.get("customer_company_name") ?? "").trim()) {
      const input = form.elements.namedItem("customer_company_name") as HTMLInputElement;
      input.setCustomValidity("Bitte Firma oder Namen des Empfängers erfassen."); input.reportValidity();
      input.addEventListener("input", () => input.setCustomValidity(""), { once: true }); return;
    }
    busy.current = true; setSaving(true); setMessage({ success: null, error: null });
    let popup: Window | null = null;
    try {
      popup = intent === "issue" ? window.open("about:blank", "_blank") : null;
      if (popup) { popup.opener = null; popup.document.title = "Rechnung wird vorbereitet"; popup.document.body.textContent = "Die Rechnung wird ausgestellt und das PDF vorbereitet …"; }
      operationId.current ??= editing?.id ?? crypto.randomUUID();
      data.set("request_invoice_id", operationId.current);
      data.set("buchhaltung_id", activeBuchhaltung?.id ?? "");
      try { sessionStorage.setItem(storageKey, operationId.current); } catch { /* Stable in-memory ID remains. */ }
      const result = intent === "issue"
        ? await completeInvoiceCreation({ formData: data, savedInvoiceId: savedDraftId.current, save: saveInvoiceDraft, issue: issueInvoice, onSaved: (id) => { savedDraftId.current = id; setSavedForIssue(id); } })
        : await saveInvoiceDraft(data);
      if (result.error) {
        popup?.close();
        setMessage({ success: null, error: result.error });
        if (result.customerId) { setSelectedCustomerId(result.customerId); setEditRecipient(false); }
        if (result.recoveryRequired) setRecoveryId(result.invoiceId ?? operationId.current);
        else if (!savedDraftId.current) { try { sessionStorage.removeItem(storageKey); } catch { /* no-op */ } }
        return;
      }
      try { sessionStorage.removeItem(storageKey); } catch { /* no-op */ }
      if (intent === "draft") { router.push("/rechnungen?gespeichert=1"); router.refresh(); return; }
      if (result.invoiceId) {
        setIssuedNumber(result.invoiceNumber ?? null);
        setIssuedId(result.invoiceId); setMessage({ success: result.success ?? "Rechnung ausgestellt.", error: null });
        await openIssuedPdf(result.invoiceId, popup);
        router.refresh();
      }
    } catch {
      popup?.close();
      if (!savedDraftId.current) setRecoveryId(operationId.current);
      setMessage({ success: null, error: savedDraftId.current ? "Keine eindeutige Bestätigung erhalten. Bitte erneut ausstellen: Es wird ausschließlich der bereits gespeicherte Entwurf geprüft." : "Keine eindeutige Speicherbestätigung erhalten. Bitte den vorhandenen Entwurf prüfen, bevor du fortfährst." });
    } finally { busy.current = false; setSaving(false); }
  }

  return (
    <div className="space-y-6">
      {editor ? <header className="space-y-4">
        <Link href="/rechnungen" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-slate-600 hover:text-brand-700"><ArrowLeft aria-hidden="true" className="h-4 w-4" />Zurück zu Rechnungen</Link>
        <div><h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{editing ? "Rechnung bearbeiten" : "Neue Rechnung"}</h1><p className="mt-2 text-sm text-slate-600">Erstelle eine Rechnung für deinen Kunden.</p></div>
        <p className="inline-flex max-w-full flex-wrap gap-x-2 rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-700"><span>Buchhaltung:</span><strong>{activeBuchhaltung?.name ?? "Keine ausgewählt"}</strong><span>· {activeBuchhaltung?.country} · {defaultCurrency}</span></p>
      </header> : null}
      <div aria-live="polite"><FormFeedback success={message.success} error={message.error} /></div>
      {recoveryId ? <Card className="space-y-3 border-amber-200"><p className="text-sm text-slate-700">Eine Speicheranfrage wurde bereits gestartet. Prüfe den vorhandenen Entwurf und seinen Status, bevor du fortfährst.</p><a href={`/rechnungen/neu?edit=${recoveryId}`} onClick={() => { try { sessionStorage.removeItem(storageKey); } catch { /* no-op */ } }} className="inline-flex min-h-12 items-center font-semibold text-brand-700">Vorhandenen Entwurf prüfen</a></Card> : null}
      {issuedId ? <Card className="space-y-3 border-emerald-200"><h2 className="text-lg font-semibold text-slate-950">Rechnung ausgestellt</h2><div className="flex flex-wrap gap-2"><InvoicePdfActions invoiceId={issuedId} invoiceNumber={issuedNumber} recipientName={recipientName || selectedCustomer?.company_name || recipientValue("company_name")} previewLabel="PDF öffnen" /><Link href="/rechnungen" className="inline-flex min-h-12 items-center px-4 font-medium text-brand-700">Zur Rechnungsübersicht</Link></div></Card> : null}
      {invalidEdit ? <Card><p className="text-slate-700">Dieser Entwurf ist nicht verfügbar oder wurde bereits ausgestellt. Bitte prüfe den aktuellen Status in der Rechnungsübersicht.</p></Card> : null}
      {editor && !activeBuchhaltung ? <Card><p className="text-slate-700">Bitte wähle zuerst eine Buchhaltung aus.</p></Card> : null}
      {editor && activeBuchhaltung && !senderComplete && !issuedId ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">Die Ausstellerdaten sind noch unvollständig. Du kannst einen Entwurf speichern. <Link href="/einstellungen" className="font-semibold underline">Rechnungseinstellungen öffnen</Link></div> : null}

      {!readOnly && editor && !invalidEdit && activeBuchhaltung && !issuedId ? (

        <form onSubmit={submitEditor} onInvalidCapture={() => setEditRecipient(true)} className="grid min-w-0 items-start gap-8 2xl:grid-cols-[minmax(0,1fr)_20rem]">
              <fieldset disabled={saving || Boolean(savedForIssue) || Boolean(recoveryId)} className="min-w-0 space-y-8 disabled:opacity-70">
              {editing ? <input name="id" type="hidden" value={editing.id} /> : null}
              <input
                name="items_json"
                type="hidden"
                value={JSON.stringify(
                  items.map((item) => ({
                    ...item,
                    vatRate: kleinunternehmer ? 0 : item.vatRate
                  }))
                )}
              />
              <section className="grid min-w-0 gap-5 border-b border-slate-200 pb-8 sm:grid-cols-2">
                <div className="sm:col-span-2"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">Schritt 1</p><h3 className="text-xl font-semibold text-slate-950">Empfänger</h3></div>
                <div className="sm:col-span-2 flex flex-wrap gap-2">{customers.length ? <Button type="button" variant={selectedCustomerId ? "primary" : "secondary"} onClick={() => { setSelectedCustomerId(customers[0]?.id ?? ""); setRecipientName(""); setEditRecipient(false); }}>Bestehenden Empfänger wählen</Button> : null}<Button type="button" variant={!selectedCustomerId ? "primary" : "secondary"} onClick={() => { setSelectedCustomerId(""); setRecipientName(""); setEditRecipient(false); }}>Neuen Empfänger erfassen</Button></div>
                {customers.length ? <><Field label="Empfänger suchen">
                  <Input value={customerSearch} onChange={(event) => setCustomerSearch(event.target.value)} type="search" placeholder="Name, E-Mail oder Ort" />
                </Field>
                <Field label="Bestehenden Empfänger verwenden">
                  <Select name="customer_id" value={selectedCustomerId} onChange={(event) => { setSelectedCustomerId(event.target.value); setRecipientName(""); setEditRecipient(false); }}>
                    <option value="">Neuen Empfänger erfassen</option>
                    {matchingCustomers.map((customer) => <option key={customer.id} value={customer.id}>{customer.company_name} · {customer.email}</option>)}
                  </Select>
                </Field></> : null}
                {selectedCustomer && !editRecipient ? <div className="sm:col-span-2 flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-slate-100 p-5"><div className="min-w-0 break-words text-sm leading-6 text-slate-600"><p className="font-semibold text-slate-950">{selectedCustomer.company_name}</p><p>{selectedCustomer.street}</p><p>{selectedCustomer.postal_code} {selectedCustomer.city} · {selectedCustomer.country}</p><p className="break-all">{selectedCustomer.email}</p></div><Button type="button" variant="ghost" onClick={() => setEditRecipient(true)}>Empfänger bearbeiten</Button></div> : null}
                <div className={cn("sm:col-span-2 grid min-w-0 gap-5 sm:grid-cols-2", recipientCollapsed && "hidden")}>
                <label className="sm:col-span-2 flex min-h-12 items-center gap-3 rounded-xl bg-slate-50 px-4 text-sm text-slate-700"><input name="save_customer" type="checkbox" value="true" defaultChecked={!selectedCustomerId} className="h-5 w-5 rounded border-slate-300 text-brand-600 focus:ring-brand-500" /> Empfänger für spätere Rechnungen speichern</label>
              <Field label="Firma / Name">
                <Input
                  key={`${customerFieldKey}-company`}
                  name="customer_company_name"
                  onChange={(event) => setRecipientName(event.target.value)}
                  required
                  defaultValue={recipientValue("company_name") || ""}
                />
              </Field>
              <Field label="Kontakt optional">
                <Input
                  key={`${customerFieldKey}-contact`}
                  name="customer_contact_name"
                  defaultValue={recipientValue("contact_name") || ""}
                />
              </Field>
              <Field label="Strasse">
                  <Input
                    key={`${customerFieldKey}-street`}
                    name="customer_street"
                  required
                  defaultValue={recipientValue("street") || ""}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-[0.7fr_1.3fr]">
                <Field label="PLZ">
                  <Input
                    key={`${customerFieldKey}-postal`}
                    name="customer_postal_code"
                    required
                    defaultValue={recipientValue("postal_code") || ""}
                  />
                </Field>
                <Field label="Ort">
                  <Input
                    key={`${customerFieldKey}-city`}
                    name="customer_city"
                    required
                    defaultValue={recipientValue("city") || ""}
                  />
                </Field>
              </div>
              <Field label="Land">
                <Input
                  key={`${customerFieldKey}-country`}
                  name="customer_country"
                  required
                  defaultValue={recipientValue("country") || activeBuchhaltung?.country || ""}
                />
              </Field>
              <Field label="E-Mail">
                <Input
                  key={`${customerFieldKey}-email`}
                  name="customer_email"
                  type="email"
                  required
                  defaultValue={recipientValue("email") || ""}
                />
              </Field>
              </div>
              </section>

              <section className="grid min-w-0 gap-5 border-b border-slate-200 pb-8 sm:grid-cols-2">
                <div className="sm:col-span-2"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">Schritt 2</p><h3 className="text-xl font-semibold text-slate-950">Rechnungsdetails</h3></div>
              <Field label="Ausstellungsdatum">
                <Input
                  name="issue_date"
                  type="date"
                  required
                  value={issueDate}
                  onChange={(event) => setIssueDate(event.target.value)}
                />
              </Field>
              <Field label="Zahlungsziel">
                <Select
                  name="payment_term"
                  value={paymentTerm}
                  onChange={(event) => setPaymentTerm(event.target.value)}
                >
                  {["sofort", "7 Tage", "14 Tage", "30 Tage", "1 Monat", "benutzerdefiniert"].map((term) => (
                    <option key={term} value={term}>
                      {term}
                    </option>
                  ))}
                </Select>
              </Field>
              {paymentTerm === "benutzerdefiniert" ? (
                <Field label="Fälligkeitsdatum">
                  <Input
                    name="custom_due_date"
                    type="date"
                    required
                    value={customDueDate}
                    onChange={(event) => setCustomDueDate(event.target.value)}
                  />
                </Field>
              ) : (
                <input name="custom_due_date" type="hidden" value={dueDate} />
              )}
              <Field label="Rechnungswährung">
                <Select
                  name="currency"
                  value={currency}
                  onChange={(event) => {
                    const nextCurrency = event.target.value as CurrencyCode;
                    setCurrency(nextCurrency);
                    setBankAccountId(fallbackBankId(nextCurrency));
                  }}
                >
                  <option value="EUR">EUR</option>
                  <option value="CHF">CHF</option>
                </Select>
              </Field>
              {isSwissBook ? <Field label="Mehrwertsteuer" hint="Die Steuerbefreiung setzt die MwSt. der Positionen auf null. Ein reiner Hinweis verändert die Beträge nicht.">
                <input name="kleinunternehmer" type="hidden" value={String(kleinunternehmer)} />
                <Select value={kleinunternehmer ? "exempt" : legalNotices.art10_mwstg ? "notice" : "taxable"} onChange={(event) => {
                  setKleinunternehmer(event.target.value === "exempt");
                  if (event.target.value !== "exempt") setLegalNotices((value) => ({ ...value, art10_mwstg: event.target.value === "notice" }));
                }}>
                  <option value="taxable">MwSt. laut Positionen</option>
                  <option value="exempt">Steuerbefreiung nach Art. 10 MWSTG</option>
                  <option value="notice">Art. 10 MWSTG nur als Hinweis anzeigen</option>
                </Select>
              </Field> : <label className="flex min-h-12 items-center gap-3 rounded-xl bg-slate-50 px-4 text-sm text-slate-700"><input name="kleinunternehmer" type="checkbox" value="true" checked={kleinunternehmer} onChange={(event) => setKleinunternehmer(event.target.checked)} className="h-5 w-5 rounded border-slate-300 text-brand-600 focus:ring-brand-500" /> {vatExemptionLabel}</label>}

              </section>
              <section className="min-w-0 space-y-5">
                <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">Schritt 3</p><h3 className="mt-1 text-xl font-semibold text-slate-950">Leistungen und Positionen</h3><p className="mt-2 text-sm text-slate-600">Was stellst du deinem Kunden in Rechnung?</p></div>
              <div className="space-y-3">
                <div className="grid gap-3">
                  {items.map((item, index) => (
                    <div key={index} className="grid min-w-0 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:p-5">
                      <div className="sm:col-span-2 flex items-center justify-between gap-3"><span className="text-sm font-semibold text-slate-500">Position {index + 1}</span><span className="font-semibold text-slate-950">{formatCents(calculateInvoiceItem({ ...item, currency, vatRate: kleinunternehmer ? 0 : item.vatRate }).grossAmountCents, currency)}</span></div>
                      <div className="sm:col-span-2"><Field label="Leistung"><Input required
                        placeholder="Produkt oder Dienstleistung"
                        value={item.title}
                        onChange={(event) =>
                          setItems((value) => value.map((row, rowIndex) => rowIndex === index ? { ...row, title: event.target.value } : row))
                        }
                        /></Field></div>
                      <Field label="Menge"><Input
                        type="number"
                        step="0.0001"
                        min="0.0001"
                        required
                        value={item.quantity}
                        onChange={(event) =>
                          setItems((value) => value.map((row, rowIndex) => rowIndex === index ? { ...row, quantity: Number(event.target.value) } : row))
                        }
                      /></Field>
                      <Field label="Einheit"><Input
                        placeholder="Einheit"
                        value={item.unit}
                        onChange={(event) =>
                          setItems((value) => value.map((row, rowIndex) => rowIndex === index ? { ...row, unit: event.target.value } : row))
                        }
                      /></Field>
                      <Field label="Preis pro Einheit"><Input
                        name={`unit_price_${index}`}
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.unitPrice}
                        onChange={(event) =>
                          setItems((value) => value.map((row, rowIndex) => rowIndex === index ? { ...row, unitPrice: Number(event.target.value) } : row))
                        }
                      /></Field>
                      {!kleinunternehmer ? <Field label="MwSt. %"><Input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={kleinunternehmer}
                        value={kleinunternehmer ? 0 : item.vatRate}
                        onChange={(event) =>
                          setItems((value) => value.map((row, rowIndex) => rowIndex === index ? { ...row, vatRate: Number(event.target.value) } : row))
                        }
                      /></Field> : null}
                      <div className="sm:col-span-2"><Field label="Beschreibung (optional)"><Textarea
                        placeholder="Beschreibung optional"
                        value={item.description}
                        onChange={(event) =>
                          setItems((value) => value.map((row, rowIndex) => rowIndex === index ? { ...row, description: event.target.value } : row))
                        }
                      /></Field></div>
                      <Button
                        type="button"
                        variant="ghost"
                        className="justify-self-start text-sm"
                        disabled={items.length === 1}
                        onClick={() => setItems((value) => value.filter((_, rowIndex) => rowIndex !== index))}
                      >
                        Entfernen
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
              <Button type="button" variant="secondary" onClick={() => setItems((value) => [...value, { ...emptyItem }])}><Plus aria-hidden="true" className="mr-2 h-4 w-4" />Position hinzufügen</Button>
              </section>
              <details className="rounded-2xl border border-slate-200 p-4">
                <summary className="cursor-pointer text-lg font-semibold text-slate-900">Rechtliche Hinweise und weitere Optionen</summary>
              <section className="mt-5 space-y-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-950">Rechtliche Hinweise</h3>
                  <p className="mt-1 text-sm text-slate-600">Optionale Anzeigehinweise. Sie ändern weder Steuern noch Beträge oder Zahlungslogik.</p>
                </div>
                <div className="grid gap-3">
                  {!isSwissBook ? <label className="flex min-h-12 items-center gap-3 rounded-xl bg-slate-50 px-4 text-sm text-slate-700"><input name="legal_notice_art10_mwstg" type="checkbox" value="true" checked={legalNotices.art10_mwstg} onChange={(event) => setLegalNotices((value) => ({ ...value, art10_mwstg: event.target.checked }))} className="h-5 w-5 shrink-0 rounded border-slate-300 text-brand-600 focus:ring-brand-500" /> Art. 10 MWSTG</label> : <input name="legal_notice_art10_mwstg" type="hidden" value={String(legalNotices.art10_mwstg)} />}
                  <label className="flex min-h-12 items-center gap-3 rounded-xl bg-slate-50 px-4 text-sm text-slate-700"><input name="legal_notice_reverse_charge" type="checkbox" value="true" checked={legalNotices.reverse_charge} onChange={(event) => setLegalNotices((value) => ({ ...value, reverse_charge: event.target.checked }))} className="h-5 w-5 shrink-0 rounded border-slate-300 text-brand-600 focus:ring-brand-500" /> Reverse Charge (§ 13b UStG)</label>
                  <label className="flex min-h-12 items-center gap-3 rounded-xl bg-slate-50 px-4 text-sm text-slate-700"><input name="legal_notice_custom_enabled" type="checkbox" value="true" checked={legalNotices.custom_note !== null} onChange={(event) => setLegalNotices((value) => ({ ...value, custom_note: event.target.checked ? value.custom_note || "" : null }))} className="h-5 w-5 shrink-0 rounded border-slate-300 text-brand-600 focus:ring-brand-500" /> Freier Hinweis</label>
                  {legalNotices.custom_note !== null ? <Field label="Freier Hinweis"><Textarea name="legal_notice_custom_note" value={legalNotices.custom_note} onChange={(event) => setLegalNotices((value) => ({ ...value, custom_note: event.target.value }))} maxLength={2000} placeholder="Leistung wurde vollständig erbracht." /></Field> : null}
                </div>
              </section>
                <div className="mt-4 grid gap-4 lg:grid-cols-2"><Field label="Bankverbindung"><Select aria-describedby={!hasPaymentBank ? "invoice-bank-error" : undefined} name="bank_account_id" value={bankAccountId} onChange={(event) => setBankAccountId(event.target.value)}><option value="">Keine Bankverbindung</option>{bankAccounts.map((bank) => <option key={bank.id} value={bank.id}>{bank.label} · {bank.currency}</option>)}</Select>{!hasPaymentBank ? <span id="invoice-bank-error" className="text-xs text-rose-700">Bitte eine vollständige Bankverbindung hinterlegen.</span> : null}</Field>
                {!isSwissBook && currency === "EUR" ? <label className="flex min-h-12 items-center gap-3 rounded-xl bg-slate-50 px-4 text-sm text-slate-700"><input name="payment_qr_enabled" type="checkbox" value="true" checked={paymentQrEnabled} onChange={(event) => setPaymentQrEnabled(event.target.checked)} className="h-5 w-5 rounded border-slate-300 text-brand-600 focus:ring-brand-500" /> EPC-QR-Code anzeigen</label> : null}
                {!isSwissBook && currency === "EUR" ? <label className="flex min-h-12 items-center gap-3 rounded-xl bg-slate-50 px-4 text-sm text-slate-700"><input name="use_uploaded_qr" type="checkbox" value="true" checked={useUploadedQr} onChange={(event) => setUseUploadedQr(event.target.checked)} className="h-5 w-5 rounded border-slate-300 text-brand-600 focus:ring-brand-500" /> Hochgeladenen QR-Code verwenden</label> : null}</div>
              <div className="mt-4"><Field label="Notiz (optional)">
                <Textarea name="notes" defaultValue={editing?.notes ?? ""} />
              </Field></div></details>
              </fieldset>
          <Card className="min-w-0 space-y-4 self-start 2xl:col-start-2 2xl:row-start-1 2xl:sticky 2xl:top-6">
            <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Zusammenfassung</p><h2 className="mt-1 text-lg font-semibold text-slate-950">Deine Rechnung</h2><p className="mt-2 break-words text-sm text-slate-600">{recipientName || selectedCustomer?.company_name || recipientValue("company_name") || "Noch kein Empfänger gewählt"}</p></div>
            <div className="break-words rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Fällig bis</p>
              <p className="mt-1 text-lg font-semibold text-slate-950">{formatDate(dueDate)}</p>
              <p className="mt-4 text-3xl font-semibold text-slate-950">
                {formatCents(totals.gross, currency)}
              </p>
              <div className="mt-4 space-y-2 text-sm text-slate-700">
                <div className="flex justify-between"><span>Netto</span><span>{formatCents(totals.net, currency)}</span></div>
                <div className="flex justify-between"><span>MwSt.</span><span>{formatCents(totals.vat, currency)}</span></div>
                <div className="flex justify-between font-semibold text-slate-950"><span>Brutto</span><span>{formatCents(totals.gross, currency)}</span></div>
              </div>
              {kleinunternehmer ? (
                <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
                  {vatExemptionSentence}
                </p>
              ) : null}
              <div className="mt-4 border-t border-slate-200 pt-4 text-sm text-slate-700">
                <p className="font-semibold text-slate-950">Zahlung an:</p>
                {hasPaymentBank ? (
                  <p className="mt-1">{selectedBankAccount?.account_holder}<br />IBAN: {selectedBankAccount?.iban}<br />{selectedBankAccount?.currency} · QR: {usesUploadedPaymentQr || usesAutomaticPaymentQr ? "aktiv" : "nicht aktiv"}</p>
                ) : (
                  <p className="mt-1 font-medium text-rose-700">Keine Bankverbindung hinterlegt.</p>
                )}
                {isSwissBook ? <p className={swissQrWarning ? "mt-3 rounded-xl bg-amber-50 p-3 text-amber-700" : "mt-3 rounded-xl bg-emerald-50 p-3 text-emerald-700"}>{swissQrWarning ?? "✓ Automatischer Swiss QR wird beim Erstellen des PDFs erzeugt."}</p> : null}
              </div>
            </div>
            {getInvoiceNoticeTexts({ legalNotices, legacyTaxNote: kleinunternehmer ? vatExemptionSentence : null }).map((notice) => <p key={notice} className="break-words text-xs leading-5 text-slate-600">{notice}</p>)}
            {editing && !savedForIssue ? <InvoicePdfActions invoiceId={editing.id} invoiceNumber={editing.invoice_number} recipientName={recipientValue("company_name")} showDownload={false} previewLabel="Gespeicherten Entwurf als PDF ansehen" /> : <p className="text-xs leading-5 text-slate-500">Das vollständige PDF mit Zahlungs-QR öffnet sich nach dem Ausstellen.</p>}
          </Card>
          <div className="min-w-0 space-y-4 2xl:col-start-1">
              {savedForIssue && !issuedId ? <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-700">Der Entwurf ist gespeichert. Beim erneuten Ausstellen wird dieselbe Rechnung verwendet. <a href={`/rechnungen/neu?edit=${savedForIssue}`} onClick={() => { try { sessionStorage.removeItem(storageKey); } catch { /* no-op */ } }} className="font-semibold underline">Entwurf bearbeiten</a></p> : null}
              <section className="space-y-4 border-t border-slate-200 pt-6">
                <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">Abschließen</p><h3 className="mt-1 text-xl font-semibold text-slate-950">Rechnung prüfen und abschließen</h3><p className="mt-2 text-sm text-slate-600">{formatCents(totals.gross, currency)} · Fällig am {formatDate(dueDate)}</p></div>
                <FormFeedback success={message.success} error={message.error} />
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <Button type="submit" name="intent" value="draft" formNoValidate variant="secondary" disabled={saving || Boolean(recoveryId) || Boolean(savedForIssue)}>Entwurf speichern</Button>
                  <Button type="submit" name="intent" value="issue" disabled={saving || Boolean(recoveryId)} className="whitespace-normal">{saving ? "Rechnung wird verarbeitet …" : "Rechnung ausstellen & PDF öffnen"}</Button>
                </div><p className="text-xs leading-5 text-slate-500">Ein Entwurf kann später vervollständigt werden. Beim Ausstellen wird die Rechnungsnummer vergeben. Der Versand erfolgt separat.</p>
              </section>
          </div>
        </form>
      ) : readOnly ? (
        <Card className="border-amber-200 bg-amber-50">
          <p className="text-sm font-medium text-amber-700">
            Diese Buchhaltung ist abgeschlossen und schreibgeschützt.
          </p>
        </Card>
      ) : null}

      {!editor ? <>
      <div className="grid min-w-0 gap-3 sm:grid-cols-3">{([
        ["open", "Offen"], ["overdue", "Überfällig"], ["paid", "Bezahlt"]
      ] as const).map(([group, title]) => <div key={group} className={cn("min-w-0 rounded-2xl border border-slate-200 bg-white p-4", group === "overdue" && allGroups.overdue.length > 0 && "border-rose-200")}><p className="text-sm text-slate-600">{title}<span className="ml-2 text-slate-500">{allGroups[group].length}</span></p><p className="mt-2 break-words text-lg font-semibold text-slate-950">{sectionTotal(allGroups[group], group) || "–"}</p></div>)}</div>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">Rechnungsübersicht</h2>
            <p className="mt-1 text-sm text-slate-600">Offene Forderungen, Fälligkeiten und Zahlungseingänge auf einen Blick.</p>
          </div>
        </div>
        <Field label="Rechnung oder Empfänger suchen"><Input value={search} onChange={(e) => setSearch(e.target.value)} type="search" placeholder="Rechnungsnummer oder Kundenname" /></Field>
      </div>
      <div className="grid gap-4">
        {(groupedInvoices.draft.length > 0) ? <InvoiceSection title="Entwürfe" invoices={groupedInvoices.draft} group="draft" emptyText="Keine Entwürfe." totalLabel="Entwurfswert gesamt" defaultOpen renderActions={(invoice) => <InvoiceActions invoice={invoice} />} /> : null}
        {(!normalizedSearch || groupedInvoices.overdue.length > 0) ? <InvoiceSection title="Überfällige Rechnungen" invoices={groupedInvoices.overdue} group="overdue" emptyText="Keine überfälligen Rechnungen." totalLabel="Überfällig gesamt" defaultOpen renderActions={(invoice) => <InvoiceActions invoice={invoice} />} /> : null}
        {(!normalizedSearch || groupedInvoices.open.length > 0) ? <InvoiceSection title="Offene Rechnungen" invoices={groupedInvoices.open} group="open" emptyText="Keine offenen Rechnungen." totalLabel="Offen gesamt" defaultOpen renderActions={(invoice) => <InvoiceActions invoice={invoice} />} /> : null}
        {(!normalizedSearch || groupedInvoices.paid.length > 0) ? <InvoiceSection title="Bezahlte Rechnungen" invoices={groupedInvoices.paid} group="paid" emptyText="Keine bezahlten Rechnungen." totalLabel="Bezahlt gesamt" defaultOpen={false} renderActions={(invoice) => <InvoiceActions invoice={invoice} />} /> : null}
        {(!normalizedSearch || groupedInvoices.cancelled.length > 0) ? <InvoiceSection title="Stornierte Rechnungen" invoices={groupedInvoices.cancelled} group="cancelled" emptyText="Keine stornierten Rechnungen." totalLabel="Betrag gesamt" defaultOpen={false} renderActions={(invoice) => <InvoiceActions invoice={invoice} />} /> : null}
        {normalizedSearch && searchedInvoices.length === 0 ? <Card><p className="text-sm text-slate-600">Keine Rechnungen für „{search.trim()}“ gefunden.</p></Card> : null}
      </div></> : null}
    </div>
  );
}
