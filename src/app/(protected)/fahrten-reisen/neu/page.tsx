import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { TripForm } from "@/components/forms/trip-form";
import { EntryHeader } from "@/components/layout/entry-header";
import { ReadOnlyNotice } from "@/components/layout/read-only-notice";
import { getAccountingContext, getMileageYearSettings, getTripTemplates } from "@/lib/data";
import { createTripTemplatePreset, templateToPreset } from "@/lib/trip-templates";
import type { Reimbursement, Trip } from "@/lib/db-types";

export const metadata: Metadata = { title: "Neue Fahrt" };
export default async function NewTripPage({ searchParams }: { searchParams?: Promise<{ edit?: string; duplicate?: string; template?: string }> }) {
  const params = await searchParams;
  const [{ supabase, user, settings, activeBuchhaltung }, mileageSettings, templates] = await Promise.all([getAccountingContext(), getMileageYearSettings(), getTripTemplates()]);
  const sourceId = params?.edit || params?.duplicate;
  let source: Trip | null = null;
  let reimbursement: Reimbursement | null = null;
  if (sourceId && activeBuchhaltung) {
    const { data, error } = await supabase.from("trips").select("*, trip_stops(*), trip_segments(*)").eq("id", sourceId).eq("user_id", user.id).eq("buchhaltung_id", activeBuchhaltung.id).maybeSingle();
    if (error) throw new Error("Die Fahrt konnte nicht geladen werden.");
    if (!data) notFound();
    source = data as Trip;
    if (params?.edit) {
      const result = await supabase.from("reimbursements").select("*").eq("source_trip_id", sourceId).eq("user_id", user.id).eq("buchhaltung_id", activeBuchhaltung.id).maybeSingle();
      if (result.error) throw new Error("Die Reisekosten konnten nicht vollständig geladen werden.");
      reimbursement = result.data as Reimbursement | null;
    }
  }
  const template = params?.template ? templates.find((item) => item.id === params.template) : null;
  if (params?.template && !template) notFound();
  const preset = !params?.edit && source ? createTripTemplatePreset(source) : template ? templateToPreset(template) : null;
  return <div className="space-y-6"><EntryHeader title={params?.edit ? "Fahrt bearbeiten" : "Neue Fahrt"} description={template ? `Vorlage „${template.name}“: Zeiten ergänzen, prüfen und speichern.` : "Erfasse eine Fahrt oder eine Reise mit mehreren Stopps."} backHref="/fahrten-reisen" backLabel="Zurück zu Fahrten & Reisen" book={activeBuchhaltung} />
    {!activeBuchhaltung || activeBuchhaltung.status === "abgeschlossen" ? <ReadOnlyNotice /> : <TripForm
      key={`${activeBuchhaltung.id}:${sourceId ?? template?.id ?? "new"}`} homeAddress={settings?.default_home_address}
      businessCountry={activeBuchhaltung.country} reportingCurrency={activeBuchhaltung.reporting_currency} defaultCurrency={activeBuchhaltung.reporting_currency}
      fallbackRate={settings?.default_manual_chf_eur_rate ?? 1} activeBuchhaltung={activeBuchhaltung} mileageSettings={mileageSettings}
      defaultYear={settings?.business_year ?? new Date().getFullYear()} templates={templates} initialTrip={params?.edit ? source : null} duplicatePreset={preset} initialTemplateId={template?.id} initialReimbursement={reimbursement} />}
  </div>;
}
