"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export function PwaProvider() {
  const [offline, setOffline] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const updating = useRef(false);
  useEffect(() => {
    const online = () => setOffline(!navigator.onLine);
    online();
    window.addEventListener("online", online); window.addEventListener("offline", online);
    let registration: ServiceWorkerRegistration | undefined;
    const check = () => { if (document.visibilityState === "visible") void registration?.update().catch(() => {}); };
    const controller = () => { if (updating.current) window.location.reload(); };
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker.addEventListener("controllerchange", controller);
      void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then((value) => {
        registration = value;
        if (value.waiting) setWaiting(value.waiting);
        value.addEventListener("updatefound", () => {
          const worker = value.installing;
          worker?.addEventListener("statechange", () => { if (worker.state === "installed" && navigator.serviceWorker.controller) setWaiting(worker); });
        });
      }).catch(() => { /* Browser use remains available if installation is unsupported. */ });
      document.addEventListener("visibilitychange", check);
    }
    return () => {
      window.removeEventListener("online", online); window.removeEventListener("offline", online);
      document.removeEventListener("visibilitychange", check);
      if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("controllerchange", controller);
    };
  }, []);
  if (offline) return <div role="alert" className="fixed inset-0 z-[200] grid place-items-center bg-slate-950 p-6 text-white"><div className="max-w-md space-y-4"><p>Steuerfux</p><h1 className="text-2xl font-semibold">Keine Internetverbindung</h1><p>Verbinde dich erneut, um deine Buchhaltung sicher zu verwenden.</p><p className="text-sm">Es werden keine Buchungen offline gespeichert. Deine Eingaben bleiben in dieser Ansicht erhalten.</p><Button onClick={() => { if (navigator.onLine) setOffline(false); }}>Erneut versuchen</Button></div></div>;
  return waiting ? <div role="status" className="border-b border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-900"><span>Eine Aktualisierung ist bereit. Schließe deine Eingabe vor dem Neuladen ab. </span><Button variant="secondary" onClick={() => { updating.current = true; waiting.postMessage({ type: "ACTIVATE_UPDATE" }); }}>Aktualisierung laden</Button></div> : null;
}
