import Link from "next/link";
import { redirect } from "next/navigation";
import { deleteTrip } from "@/app/actions/finance";
import { SaveTripTemplateButton } from "@/components/forms/save-trip-template-button";
import { PageHeader } from "@/components/layout/page-header";
import { ReadOnlyNotice } from "@/components/layout/read-only-notice";
import { getSelectedMonth } from "@/components/records/month-filter";
import { RecordOverview } from "@/components/records/record-overview";
import { DeleteButton } from "@/components/records/delete-button";
import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { getModuleData, getTripTemplates } from "@/lib/data";
import { formatCurrency, formatDateTime } from "@/lib/utils";

export default async function TripsPage({ searchParams }: { searchParams?: Promise<{ duplicate?: string; edit?: string; month?: string; gespeichert?: string; template?: string }> }) {
  const params = await searchParams;
  if (params?.edit || params?.duplicate || params?.template) {
    const query = new URLSearchParams();
    for (const key of ["edit", "duplicate", "template"] as const) if (params[key]) query.set(key, params[key]);
    redirect(`/fahrten-reisen/neu?${query.toString()}`);
  }
  const [data, templates] = await Promise.all([getModuleData(undefined, ["trips"]), getTripTemplates()]);
  const { trips, activeBuchhaltung, businessYear } = data;
  const readOnly = !activeBuchhaltung || activeBuchhaltung.status === "abgeschlossen";
  const sortedTemplates = [...templates].sort((a,b) => Number(/^probe$/i.test(b.name.trim())) - Number(/^probe$/i.test(a.name.trim())) || a.name.localeCompare(b.name, "de"));
  return <div className="space-y-6"><PageHeader title="Fahrten & Reisen" description={`Fahrten, Reisekosten und Abzüge für ${businessYear} verwalten.`} actions={!readOnly ? <Link href="/fahrten-reisen/neu"><Button>Neue Fahrt</Button></Link> : null} />
    {readOnly ? <ReadOnlyNotice /> : null}{params?.gespeichert === "1" ? <FormFeedback success="Fahrt gespeichert" error={null} /> : null}
    {!readOnly ? <section className="space-y-3"><h2 className="text-lg font-semibold text-slate-950">Häufige Fahrten</h2>{sortedTemplates.length ? <><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{sortedTemplates.slice(0,3).map((template) => <Link key={template.id} href={`/fahrten-reisen/neu?template=${template.id}`} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500"><p className="font-semibold text-slate-950">{template.name}</p><p className="mt-1 break-words text-xs leading-5 text-slate-500">{template.start_point} → {template.stops.at(-1)?.location ?? template.end_point}</p><p className="mt-3 text-sm font-medium text-brand-700">Fahrt mit Vorlage erfassen</p></Link>)}</div>{sortedTemplates.length > 3 ? <details><summary className="cursor-pointer py-3 text-sm font-medium text-slate-700">Weitere Vorlagen</summary><div className="flex flex-wrap gap-2">{sortedTemplates.slice(3).map((template) => <Link key={template.id} href={`/fahrten-reisen/neu?template=${template.id}`} className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-900">{template.name}</Link>)}</div></details> : null}</> : <p className="text-sm text-slate-600">Speichere eine wiederkehrende Fahrt über „Als Vorlage speichern“. Sie steht hier für die nächste Erfassung bereit.</p>}</section> : null}
    <RecordOverview key={activeBuchhaltung?.id} initialMonth={getSelectedMonth(params?.month)} emptyText="Noch keine Fahrten erfasst. Starte mit „Neue Fahrt“." records={trips.map((trip) => ({
      id: trip.id, date: trip.start_at, title: trip.title, subtitle: trip.business_reason,
      searchText: `${trip.title} ${trip.business_reason} ${trip.start_point} ${trip.end_point} ${(trip.trip_stops ?? []).map((stop: {location: string}) => stop.location).join(" ")}`,
      amount: formatCurrency(trip.deductible_total_reporting, trip.reporting_currency), fields: [
        { label: "Zeitraum", value: `${formatDateTime(trip.start_at)} – ${formatDateTime(trip.end_at)}` },
        { label: "Route", value: [trip.start_point, ...(trip.trip_stops ?? []).slice().sort((a: {sort_order: number}, b: {sort_order: number}) => a.sort_order - b.sort_order).map((stop: {location: string}) => stop.location), trip.end_point].join(" → ") },
        { label: "Geschäftliche Kilometer", value: `${(trip.trip_segments ?? []).filter((segment: {is_business: boolean}) => segment.is_business).reduce((sum: number, segment: {kilometers: number}) => sum + Number(segment.kilometers), 0).toLocaleString("de-DE")} km` },
        { label: "Hinweis", value: trip.mixed_trip_warning || "–" }
      ], actions: !readOnly ? <><Link href={`/fahrten-reisen/neu?edit=${trip.id}`} className="flex min-h-12 items-center rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100">Bearbeiten</Link><Link href={`/fahrten-reisen/neu?duplicate=${trip.id}`} className="flex min-h-12 items-center rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100">Duplizieren</Link><SaveTripTemplateButton tripId={trip.id} /><DeleteButton id={trip.id} action={deleteTrip} label="Fahrt" /></> : <p className="p-3 text-sm text-slate-500">Schreibgeschützt</p>
    }))} />
  </div>;
}
