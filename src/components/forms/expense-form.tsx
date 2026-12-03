"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useFinancialSubmission } from "@/components/forms/use-financial-submission";
import { upsertExpense } from "@/app/actions/finance";
import { ExchangeRateInput } from "@/components/forms/exchange-rate-input";
import { FormFeedback } from "@/components/forms/form-feedback";
import { MoneyPreview } from "@/components/forms/money-preview";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getDepreciationSuggestion } from "@/lib/depreciation";
import type { BusinessCountry, CurrencyCode, ReportingCurrency, TaxMode } from "@/lib/db-types";
import { formatCurrency, toLocalDateInputValue } from "@/lib/utils";

export function ExpenseForm({
  bookId,
  fallbackRate,
  reportingCurrency,
  defaultCurrency,
  defaultTaxMode,
  businessCountry,
  showAdvisorDetails = false
}: {
  bookId: string;
  fallbackRate: number;
  reportingCurrency: ReportingCurrency;
  defaultCurrency: CurrencyCode;
  defaultTaxMode: TaxMode;
  businessCountry: BusinessCountry;
  showAdvisorDetails?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const { submit, pending, success, error, recoveryId, resolvePending } = useFinancialSubmission({ kind: "expense", bookId, overview: "/ausgaben", action: upsertExpense });
  const [amount, setAmount] = useState(0);
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [rate, setRate] = useState(1);
  const [deductiblePercentage, setDeductiblePercentage] = useState(100);
  const [category, setCategory] = useState("");
  const [isDepreciable, setIsDepreciable] = useState("false");
  const [reimbursableToClient, setReimbursableToClient] = useState("false");
  const [clientShareMode, setClientShareMode] = useState<"fixed" | "percentage">("fixed");
  const [clientSharePercentage, setClientSharePercentage] = useState(0);
  const [clientShareFixedAmount, setClientShareFixedAmount] = useState(0);
  const [clientShareFixedCurrency, setClientShareFixedCurrency] =
    useState<CurrencyCode>(defaultCurrency);
  const [clientShareFixedRate, setClientShareFixedRate] = useState(1);
  const [receiptName, setReceiptName] = useState("");
  const [selectedReceipt, setSelectedReceipt] = useState<File | null>(null);

  const preview = useMemo(() => {
    const amountReporting =
      currency === reportingCurrency
        ? amount
        : reportingCurrency === "EUR"
          ? amount * rate
          : amount / rate;
    const fixedClientShareReporting =
      clientShareFixedCurrency === reportingCurrency
        ? clientShareFixedAmount
        : reportingCurrency === "EUR"
          ? clientShareFixedAmount * clientShareFixedRate
          : clientShareFixedAmount / clientShareFixedRate;
    const clientShareReporting =
      reimbursableToClient !== "true"
        ? 0
        : clientShareMode === "fixed"
          ? fixedClientShareReporting
          : amountReporting * (clientSharePercentage / 100);
    const deductibleReporting = amountReporting * (deductiblePercentage / 100);
    return {
      amountReporting,
      clientShareReporting,
      deductibleReporting,
      effectiveReporting: amountReporting - clientShareReporting,
      effectiveDeductibleReporting: Math.max(deductibleReporting - clientShareReporting, 0)
    };
  }, [
    amount,
    clientShareFixedAmount,
    clientShareFixedCurrency,
    clientShareFixedRate,
    clientShareMode,
    clientSharePercentage,
    currency,
    deductiblePercentage,
    rate,
    reimbursableToClient,
    reportingCurrency
  ]);

  const suggestion = useMemo(
    () => getDepreciationSuggestion(businessCountry, preview.amountReporting, category || "Allgemein"),
    [businessCountry, preview.amountReporting, category]
  );

  return (
    <div className="min-w-0">
      <form
        ref={formRef}
        onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); if (selectedReceipt) data.set("receipt_file", selectedReceipt); void submit(data); }}
        className="grid min-w-0 gap-6"
      >
        <fieldset disabled={pending || Boolean(recoveryId)} className="grid min-w-0 gap-5 lg:grid-cols-2">
        <div className="lg:col-span-2"><p className="text-xs font-semibold uppercase tracking-widest text-brand-700">Schritt 1</p><h2 className="mt-1 text-xl font-semibold text-slate-950">Basisdaten</h2></div>
        <Field label="Zahlungsdatum">
          <Input name="payment_date" type="date" required defaultValue={toLocalDateInputValue()} />
        </Field>
        <Field label="Beschreibung">
          <Input name="description" required placeholder="z. B. Parkticket Pilatus Arena" />
        </Field>
        <Field label="Kategorie">
          <Input
            name="category"
            list="expense-categories"
            placeholder="z. B. Technik, Software, Reise"
            onChange={(event) => setCategory(event.target.value)}
          />
        </Field>
        <datalist id="expense-categories">{["Allgemein", "Technik", "Software", "Reise", "Büro", "Bewirtung"].map((value) => <option key={value} value={value} />)}</datalist>
        <Field label="Betrag">
          <Input
            name="original_amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            required
            onChange={(event) => setAmount(Number(event.target.value))}
          />
        </Field>
        <Field label="Originalwährung">
          <Select
            name="currency"
            value={currency}
            onChange={(event) => setCurrency(event.target.value as CurrencyCode)}
          >
            <option value="EUR">EUR</option>
            <option value="CHF">CHF</option>
          </Select>
        </Field>
        <section className="lg:col-span-2 space-y-4 border-t border-slate-200 pt-6"><div><p className="text-xs font-semibold uppercase tracking-widest text-brand-700">Schritt 2</p><h2 className="mt-1 text-xl font-semibold text-slate-950">Beleg</h2></div>
        <Field label="Foto oder Datei auswählen" hint="PDF, JPEG, PNG oder HEIC; höchstens 6 MB."><Input name="receipt_file" type="file" accept="application/pdf,image/jpeg,image/png,image/heic,image/heif,.heic,.heif" onChange={(event) => { const file = event.target.files?.[0] ?? null; setSelectedReceipt(file); setReceiptName(file?.name ?? ""); }} /></Field>
        <label className="inline-flex min-h-12 cursor-pointer items-center rounded-xl bg-slate-100 px-4 py-3 text-sm font-medium text-slate-900 focus-within:ring-2 focus-within:ring-brand-500">Foto aufnehmen<input type="file" accept="image/jpeg,image/png,image/heic,image/heif" capture="environment" className="sr-only" onChange={(event) => { const file = event.target.files?.[0] ?? null; if (file) { setSelectedReceipt(file); setReceiptName(file.name); } }} /></label>
        <input name="receipt_available" type="hidden" value={receiptName ? "true" : "false"} /><p className="break-words text-sm text-slate-600">{receiptName ? "Ausgewählt: " + receiptName : "Optional: Beleg jetzt hinzufügen oder später nachreichen."}</p></section>
        {currency !== reportingCurrency ? (
          <div
            className="lg:col-span-2"
            onChange={(event) => {
              const target = event.target as HTMLInputElement;
              if (target.name === "exchange_rate") setRate(Number(target.value));
              if (target.name === "client_share_fixed_exchange_rate") {
                setClientShareFixedRate(Number(target.value));
              }
            }}
          >
            <ExchangeRateInput
              dateName="payment_date"
              fallbackRate={fallbackRate}
              onRateChange={setRate}
              label={`Wechselkurs für ${currency} -> ${reportingCurrency}`}
            />
          </div>
        ) : (
          <>
            <input name="exchange_rate" type="hidden" value="1" />
            <input name="exchange_rate_manual" type="hidden" value="false" />
          </>
        )}

        <input name="tax_mode" type="hidden" value={defaultTaxMode} />

        <details className="lg:col-span-2 rounded-2xl border border-line bg-slate-50 p-4 dark:bg-slate-900">
          <summary className="cursor-pointer text-sm font-medium text-slate-900">
            Weitere Optionen
          </summary>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Field label="Steuerlich absetzbar?">
              <Select
                name="deductible"
                defaultValue="true"
                onChange={(event) =>
                  setDeductiblePercentage(event.target.value === "true" ? 100 : 0)
                }
              >
                <option value="true">Ja</option>
                <option value="false">Nein</option>
              </Select>
            </Field>
            <Field label="Absetzbarer Anteil in %">
              <Input
                name="deductible_percentage"
                type="number"
                min="0"
                max="100"
                value={deductiblePercentage}
                onChange={(event) => setDeductiblePercentage(Number(event.target.value))}
              />
            </Field>
            <Field label="Kann an Kunden weiterberechnet werden?">
              <Select
                name="reimbursable_to_client"
                value={reimbursableToClient}
                onChange={(event) => {
                  const nextValue = event.target.value;
                  setReimbursableToClient(nextValue);
                  if (nextValue !== "true") {
                    setClientSharePercentage(0);
                    setClientShareFixedAmount(0);
                  }
                }}
              >
                <option value="false">Nein</option>
                <option value="true">Ja</option>
              </Select>
            </Field>
            {reimbursableToClient === "true" ? (
              <>
                <Field label="Art der Kundenbeteiligung">
                  <Select
                    name="client_share_mode"
                    value={clientShareMode}
                    onChange={(event) =>
                      setClientShareMode(event.target.value as "fixed" | "percentage")
                    }
                  >
                    <option value="fixed">Fixbetrag</option>
                    <option value="percentage">Prozentual</option>
                  </Select>
                </Field>
                {clientShareMode === "percentage" ? (
                  <Field label="Kundenbeteiligung in %">
                    <Input
                      name="client_share_percentage"
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={clientSharePercentage}
                      onChange={(event) => setClientSharePercentage(Number(event.target.value))}
                    />
                  </Field>
                ) : (
                  <>
                    <Field label="Fixe Kundenbeteiligung">
                      <Input
                        name="client_share_fixed_amount"
                        type="number"
                        min="0"
                        step="0.01"
                        value={clientShareFixedAmount}
                        onChange={(event) => setClientShareFixedAmount(Number(event.target.value))}
                      />
                    </Field>
                    <Field label="Währung der Kundenbeteiligung">
                      <Select
                        name="client_share_fixed_currency"
                        value={clientShareFixedCurrency}
                        onChange={(event) =>
                          setClientShareFixedCurrency(event.target.value as CurrencyCode)
                        }
                      >
                        <option value="EUR">EUR</option>
                        <option value="CHF">CHF</option>
                      </Select>
                    </Field>
                  </>
                )}
              </>
            ) : (
              <>
                <input name="reimbursable_to_client" type="hidden" value="false" />
                <input name="client_share_mode" type="hidden" value="fixed" />
                <input name="client_share_percentage" type="hidden" value="0" />
                <input name="client_share_fixed_amount" type="hidden" value="0" />
                <input
                  name="client_share_fixed_currency"
                  type="hidden"
                  value={clientShareFixedCurrency}
                />
              </>
            )}
            <Field label="Notiz" hint="Optional für besondere Fälle oder Begründungen.">
              <Textarea name="note" />
            </Field>
          </div>
        </details>

        {clientShareMode === "fixed" && reimbursableToClient === "true" ? (
          <div className="lg:col-span-2">
            {clientShareFixedCurrency === reportingCurrency ? (
              <>
                <input name="client_share_fixed_exchange_rate" type="hidden" value="1" />
                <input name="client_share_fixed_exchange_rate_manual" type="hidden" value="false" />
              </>
            ) : (
              <ExchangeRateInput
                dateName="payment_date"
                rateName="client_share_fixed_exchange_rate"
                manualName="client_share_fixed_exchange_rate_manual"
                fallbackRate={fallbackRate}
                defaultRate={clientShareFixedRate}
                onRateChange={setClientShareFixedRate}
                label={`Wechselkurs für Kundenbeteiligung (${clientShareFixedCurrency} -> ${reportingCurrency})`}
                hint="Nur nötig, wenn der feste Kundenanteil in einer Fremdwährung erfasst wird."
              />
            )}
          </div>
        ) : (
          <>
            <input name="client_share_fixed_exchange_rate" type="hidden" value="1" />
            <input name="client_share_fixed_exchange_rate_manual" type="hidden" value="false" />
          </>
        )}

        <details className="lg:col-span-2 rounded-2xl border border-line bg-slate-50 p-4 dark:bg-slate-900">
          <summary className="cursor-pointer text-sm font-medium text-slate-900">
            Abschreibung prüfen
          </summary>
          <div className="mt-4 grid gap-4 lg:grid-cols-4">
            <Field label="Als Abschreibung behandeln?">
              <Select
                name="is_depreciable"
                value={isDepreciable}
                onChange={(event) => setIsDepreciable(event.target.value)}
              >
                <option value="false">Nein</option>
                <option value="true">Ja</option>
              </Select>
            </Field>
            <Field label="Anschaffungswert">
              <Input name="acquisition_value" type="number" step="0.01" />
            </Field>
            <Field label="Anschaffungsdatum">
              <Input name="acquisition_date" type="date" />
            </Field>
            <Field label="Nutzungsdauer in Jahren">
              <Input
                name="useful_life_years"
                type="number"
                min="1"
                defaultValue={suggestion.defaultUsefulLifeYears}
              />
            </Field>
            <input name="depreciation_method" type="hidden" value="linear" />
            {suggestion.warning ? (
              <div className="lg:col-span-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
                {suggestion.warning}
              </div>
            ) : null}
          </div>
        </details>

        {!showAdvisorDetails ? <section className="lg:col-span-2 space-y-3 rounded-2xl bg-slate-100 p-5"><h2 className="text-xl font-semibold text-slate-950">Zusammenfassung</h2><p className="break-words text-2xl font-semibold text-slate-950">{formatCurrency(amount, currency)}</p><p className="text-sm text-slate-600">{category || "Allgemein"} · {receiptName ? "Beleg ausgewählt" : "Ohne Beleg"}</p><p className="text-xs leading-5 text-slate-500">Die Ausgabe wird erst nach bestätigter Speicherung in der Übersicht angezeigt.</p></section> : null}
        {showAdvisorDetails ? (
        <div className="grid gap-4 lg:col-span-2 lg:grid-cols-2">
          <MoneyPreview
            value={preview.amountReporting}
            currency={reportingCurrency}
            title={`Betrag in Berichtswährung (${reportingCurrency})`}
            description="Wird aus Originalbetrag, Währung und Wechselkurs berechnet."
          />
          <MoneyPreview
            value={preview.clientShareReporting}
            currency={reportingCurrency}
            title="Kundenbeteiligung"
            description="Bleibt 0, wenn nichts weiterberechnet wird."
          />
          <MoneyPreview
            value={preview.effectiveReporting}
            currency={reportingCurrency}
            title="Effektive Kosten"
            description="So stark belastet die Ausgabe dein Unternehmen."
          />
          <MoneyPreview
            value={preview.effectiveDeductibleReporting}
            currency={reportingCurrency}
            title="Steuerlich absetzbarer Betrag"
            description="Nach Kundenbeteiligung bleibt dieser Betrag steuerlich relevant."
          />
        </div>
        ) : null}

        </fieldset>
        <div aria-live="polite">
          <FormFeedback error={error} success={success} />
        </div>

        {recoveryId ? <div className="space-y-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-700"><Button type="button" variant="secondary" disabled={pending} onClick={() => void resolvePending()}>Speicherstatus prüfen</Button><p>Prüfe die gespeicherte Ausgabe, bevor du weiterarbeitest. Deine Eingaben bleiben hier erhalten.</p><Link href={`/ausgaben/${recoveryId}`} className="inline-flex min-h-12 items-center font-semibold underline">Gespeicherte Ausgabe und Beleg prüfen</Link><Link href="/ausgaben?month=all" className="block font-semibold underline">Zur Ausgabenübersicht</Link></div> : null}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button type="submit" disabled={pending || Boolean(recoveryId)}>
            {pending ? (receiptName ? "Ausgabe und Beleg werden gespeichert …" : "Ausgabe wird gespeichert …") : "Ausgabe speichern"}
          </Button>
        </div>
      </form>
    </div>
  );
}
