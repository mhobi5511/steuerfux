export default function Loading() {
  return <div role="status" aria-label="Bereich wird geladen" className="space-y-5"><p className="text-sm text-slate-600">Bereich wird geladen …</p><div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse"><div className="h-8 w-48 rounded-lg bg-slate-200" /><div className="h-28 rounded-2xl bg-slate-100" /><div className="h-40 rounded-2xl bg-slate-100" /></div></div>;
}
