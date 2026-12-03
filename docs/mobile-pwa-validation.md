# Mobile UX und PWA: Umsetzung und Validierung

## Ausgangslage

Next.js 15.5.24 mit App Router und Supabase-Authentifizierung. Manifest, öffentliche App-Icons, Apple-Metadaten, Service Worker und Offline-Seite fehlten. Die Middleware lag im Projektstamm statt neben `src/app` und war im Build nicht registriert; serverseitige Zugriffsprüfungen bestanden bereits. Mobil war die Navigation ein langes aufklappbares Menü. Bei Ausgaben und Fahrten standen Erfassungsformular und Jahresliste auf einer Seite.

## Änderungen

- Manifest mit Steuerfux als Name/Kurzname, Start `/dashboard`, Scope `/`, Standalone-Modus und abgestimmten Farben. Neue, reproduzierbare SF-Icons in 192/512 px, maskierbare Variante und Apple-Touch-Icon in 180 px. Kein bestehendes Logo ersetzt.
- Service Worker nur im Produktionsmodus und sicheren Kontext. Cache-Positivliste ausschließlich für öffentliche Icons und `/offline.html`. Finanzseiten, RSC, APIs, PDFs, Belege, Supabase-Antworten und POST-Anfragen werden nicht gespeichert oder wiederholt. Keine Offline-Buchungen, Hintergrundsynchronisierung oder Push-Nachrichten.
- Bei fehlender Verbindung allgemeine Offline-Anzeige mit Wiederholungsaktion. Eingaben bleiben nur im geöffneten Formular. Temporär wird ausschließlich eine zufällige Anfragekennung im Sitzungsspeicher aufbewahrt, kein Formularinhalt und keine Datei.
- Updates werden angeboten und erst auf ausdrücklichen Klick aktiviert. Kein automatisches Neuladen während der Erfassung. Login erhält ein geprüftes internes Rücksprungziel; externe Weiterleitungen werden abgewiesen.
- Mobile Hauptnavigation mit Dashboard, Rechnungen, Ausgaben, Wealth First, Fahrten und Mehr. Weitere Bereiche, Buchhaltungswahl, Installationshinweise und Abmelden befinden sich unter Mehr. Safe-Area-Abstände halten die Navigation von Formularabschlüssen fern; Desktop-Seitenleiste bleibt bestehen.
- Ausgaben: eigene Route `/ausgaben/neu`, Monats-/Kategoriefilter und Suche, mobile Karten und Desktop-Tabelle. Fotoaufnahme und Dateiauswahl sind getrennt; Dateiname und Speicherzustand sichtbar. Erweiterte Felder bleiben verfügbar. Gespeicherte Ausgaben und Belege unter `/ausgaben/[id]`; Nachreichen eines Belegs schreibt keine Buchung erneut.
- Fahrten: eigene Route `/fahrten-reisen/neu` für neue, duplizierte und bearbeitete Fahrten. Alte Editier-/Duplizierlinks werden weitergeleitet. Vorlagen auf der Übersicht führen direkt zur vorausgefüllten Erfassung; „Probe“ wird bevorzugt gezeigt. Pflichtzeiten bleiben sichtbar, zusätzliche Stoppdetails und Verpflegung sind aufklappbar. Kilometer-/Jahressätze und historische Berechnungen verwenden die bestehenden Funktionen.
- Gemeinsame Übersicht und portierte Aktionsmenüs, Formularkopf und Ladeanzeige. Suche und Filter arbeiten auf bereits geladenen Daten; neue Formulare laden Kontext und benötigte Konfiguration statt vollständiger Jahreslisten. Fahrtbearbeitung lädt gezielt eine Fahrt und ihre Erstattung. Standardmäßiges Next-Link-Prefetching bleibt aktiv.
- Synchroner Klickschutz, stabile UUID als Primärschlüssel für neue Datensätze und gesonderte Behandlung unklarer/teilweise erfolgreicher Antworten. Die bestehende mehrteilige Speicherroutine wurde nicht in einen neuen Buchungsprozess umgebaut. Teilfehler werden nicht als vollständiger Erfolg gemeldet.

## Bewusste Einschränkung

Ein neuer Bearbeitungsablauf für historische Ausgaben wurde nicht freigeschaltet. Die bestehende Ausgabenroutine berechnet bei Updates Werte neu und entfernt alte Erstattungszuordnungen. Eine solche Erweiterung braucht eine gesonderte Prüfung der historischen Beziehungen. Gespeicherte Werte sind lesbar, und Belege können unabhängig davon ergänzt werden. Die bereits vorhandene Fahrtbearbeitung bleibt mit ihren bisherigen Snapshot-Regeln erhalten.

## Automatische Prüfungen

- TypeScript und ESLint ohne Fehler/Warnungen.
- 100 erfolgreiche Tests einschließlich Manifest/Icon-Abmessungen, sicherer Login-Rücksprünge, kombinierter Listenfilter, Service-Worker-Cache-Ausschlüssen und Offline-Fallback.
- Isoliertes WASM-PostgreSQL prüft wiederholte Primärschlüssel bei Ausgaben/Fahrten sowie unveränderte Datensätze und Buchhaltungszuordnung. Bestehende Tests für deutsche/schweizerische Kilometersätze, Vorlagen, historische Snapshots, Rechnungsausstellung, Zahlungen, PDF und Swiss QR bleiben erfolgreich.
- Produktionsbuild einschließlich PDF-Schriftenprüfung erfolgreich. Der lokale HTTP-Test des Produktionsservers bestätigt Manifest, PNG-Icons, Service-Worker-Header, Offline-Dokument, Login-Metadaten sowie Rücksprungziele für vier geschützte URLs. Dabei wurden weder authentifizierte Anfragen noch Schreibzugriffe ausgeführt. Der Build registriert die Middleware jetzt ausdrücklich.
- Alle Datenbanktests laufen isoliert. Keine Migration erforderlich und kein SQL gegen die Produktionsdatenbank ausgeführt. Keine bestehenden Produktions-Buchhaltungsdaten geändert. Nicht veröffentlicht/deployt.

## Offene manuelle Abnahme

Der Browserzugriff war nicht verfügbar. Der zusätzliche native Chrome-Zugriff wurde vom Computer-Use-Werkzeug beendet, weil die aktuelle Browser-URL nicht sicher bestimmt werden konnte. Es fand keine tatsächliche Sichtprüfung statt; die vorübergehende, gegen Speichern gesperrte Testvorschau wurde entfernt. Android-/iOS-Installation und Standalone-Betrieb wurden nicht an echten Geräten getestet.

Nach Veröffentlichung über HTTPS auf Vercel:

1. Android/Chrome: Manifest und Icons prüfen, verfügbare Installation nutzen und eigenständigen Start testen. iOS/Safari: Teilen → Zum Home-Bildschirm; Darstellung und Start separat testen. Keine identischen Browser-Steuerelemente voraussetzen.
2. Abgemeldet eine tiefe URL öffnen, anmelden und das Rücksprungziel prüfen. Abmelden/anderes Konto: niemals vorherige Finanzdaten aus Cache Storage erhalten.
3. Cache Storage inspizieren: nur die fünf öffentlichen Dateien des Steuerfux-Caches. Rechnungen, Dashboard, APIs, PDF, Belege und Supabase-Daten dürfen dort nicht liegen.
4. Offline neu öffnen und während der Erfassung die Verbindung trennen: allgemeine Anzeige, keine Erfolgsmeldung oder Offline-Buchung, Wiederholungsaktion und korrekter Speicherstatus nach Rückkehr.
5. Breiten 320, 375, 390, 430, 768 und 1280 px, jeweils hell/dunkel: kein horizontaler Seitenüberlauf, lesbare Datums-/Betragsfelder, sichtbare Beschriftungen, freie Abschlussaktionen und Safe-Area-/Bildschirmtastaturverhalten.
6. Unterste Listenzeile: Aktionsmenü vollständig im Sichtbereich; Maus, Touch, Tab/Pfeiltasten, Escape und Außenklick prüfen. Mehr-Dialog: Fokus und Abmelden/Buchhaltungswahl erreichbar.
7. Neue Ausgabe mit Foto/PDF, Kundenanteil, Fremdwährung und Abschreibungsoptionen in einer separaten Testbuchhaltung prüfen. Langsame Antwort, Doppelklick und Belegfehler: genau eine Ausgabe, Eingaben erhalten, Beleg separat nachreichen.
8. Probe-Vorlage: Route/Zweck vorausgefüllt, neue Zeiten, datumsgerechter Jahressatz, korrekter Abzug. Privatanteil, mehrere Länder/Stopps, Mahlzeiten, Erstattungen, Duplizieren und bestehende historische Fahrt separat prüfen.
9. Update mit offenem Formular: Hinweis ohne automatischen Reload; Aktualisierung erst nach Abschluss der Eingabe laden. Bestehende Rechnungs-/PDF-/Zahlungsabläufe als Regression prüfen.

## Betroffene Dateien

- PWA: `src/app/manifest.ts`, `src/app/layout.tsx`, `src/components/pwa/pwa-provider.tsx`, `public/sw.js`, `public/offline.html`, `public/icons/*`, `scripts/generate-app-icons.mjs`, `next.config.mjs`.
- Authentifizierung: `middleware.ts` nach `src/middleware.ts` verschoben, `src/lib/supabase/middleware.ts`, `src/lib/navigation.ts`, `src/app/actions/auth.ts`, `src/components/auth/auth-form.tsx`, `src/app/(auth)/login/page.tsx`.
- Gemeinsame Oberfläche: `src/app/(protected)/layout.tsx`, `src/app/(protected)/loading.tsx`, `src/app/globals.css`, `src/components/layout/sidebar.tsx`, `src/components/layout/entry-header.tsx`, `src/components/records/record-overview.tsx`, `src/lib/record-filters.ts`.
- Erfassung: Ausgaben-/Fahrtenübersichten und neue Routen, `src/components/forms/expense-form.tsx`, `src/components/forms/trip-form.tsx`, `src/components/forms/use-financial-submission.ts`, `src/components/forms/exchange-rate-input.tsx`, `src/components/records/expense-receipt-upload.tsx`, `src/app/actions/finance.ts`.
- Tests: `tests/pwa.test.ts`, `tests/invoice-workflow.test.ts`, `scripts/verify-mobile-pwa.mjs`.

Referenz für die Next.js-Konventionen: [Manifest in Next.js 15](https://nextjs.org/docs/15/app/api-reference/file-conventions/metadata/manifest) und [offizielle PWA-Anleitung](https://nextjs.org/docs/app/guides/progressive-web-apps).

HTTP-Prüfung wiederholen: lokalen Produktionsserver mit `npm run start -- --hostname 127.0.0.1 --port 3146` starten, anschließend `node scripts/verify-mobile-pwa.mjs` ausführen. Der Test führt ausschließlich anonyme GET-Anfragen aus. Die Icons lassen sich mit `node scripts/generate-app-icons.mjs` neu erzeugen.
