import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import sharp from "sharp";
import manifest from "../src/app/manifest";
import { safeReturnTo } from "../src/lib/navigation";
import { filterRecords } from "../src/lib/record-filters";

test("manifest and actual app images satisfy standalone and Apple icon requirements", async () => {
  const app = manifest();
  assert.equal(app.name, "Steuerfux"); assert.equal(app.short_name, "Steuerfux");
  assert.equal(app.display, "standalone"); assert.equal(app.start_url, "/dashboard"); assert.equal(app.scope, "/");
  for (const icon of app.icons ?? []) {
    const info = await sharp(await readFile(new URL(`../public${icon.src}`, import.meta.url))).metadata();
    const expected = Number(icon.sizes?.split("x")[0]);
    assert.equal(info.width, expected); assert.equal(info.height, expected); assert.equal(info.format, "png");
  }
  const apple = await sharp(await readFile(new URL("../public/icons/apple-touch-icon.png", import.meta.url))).metadata();
  assert.equal(apple.width, 180); assert.equal(apple.height, 180);
  assert.ok(app.icons?.some((icon) => icon.purpose === "maskable"));
});

test("login return destinations preserve deep links and reject external or unsafe locations", () => {
  assert.equal(safeReturnTo("/fahrten-reisen/neu?template=probe"), "/fahrten-reisen/neu?template=probe");
  assert.equal(safeReturnTo("/rechnungen/neu?edit=123"), "/rechnungen/neu?edit=123");
  for (const value of [null, "https://evil.example", "//evil.example", "/\\evil.example", "/api/invoices/1/pdf", "/login", "/dashboard\n", "/dashboard/%2f%2fevil", "/ausgaben/../../api/private"]) assert.equal(safeReturnTo(value), "/dashboard");
});

test("overview search, category and month filters combine without altering the source records", () => {
  const records = [
    { id: "ch1", date: "2026-12-03", searchText: "Probe Zürich", category: "Reise" },
    { id: "ch2", date: "2026-11-03", searchText: "Software Lizenz", category: "Software" },
    { id: "ch3", date: "2026-12-05", searchText: "Probe Luzern", category: "Reise" }
  ];
  const original = structuredClone(records);
  assert.deepEqual(filterRecords(records, " ZÜRICH ", "12", "Reise").map((r) => r.id), ["ch1"]);
  assert.equal(filterRecords(records, "", "all", "").length, 3);
  assert.equal(filterRecords(records, "Probe", "11", "").length, 0);
  assert.deepEqual(records, original);
});

type WorkerEvent = { request?: { method: string; mode: string; url: string }; data?: unknown; respondWith?: (value: Promise<Response>) => void; waitUntil?: (value: Promise<unknown>) => void };
async function worker() {
  const listeners = new Map<string, (event: WorkerEvent) => void>();
  const stored = new Map<string, Response>();
  const puts: string[] = [], deleted: string[] = [];
  let offline = false, activated = 0;
  const cache = { put: async (key: string, value: Response) => { puts.push(key); stored.set(key, value); }, match: async (key: string) => stored.get(key) };
  class PublicRequest extends Request { constructor(path: string, options?: RequestInit) { super(new URL(path, "https://app.example"), options); } }
  const context = vm.createContext({ URL, Request: PublicRequest,
    self: { location: { origin: "https://app.example" }, clients: { claim: async () => {} }, addEventListener: (name: string, callback: (event: WorkerEvent) => void) => listeners.set(name, callback), skipWaiting: () => { activated++; } },
    caches: { open: async () => cache, keys: async () => ["steuerfux-public-old", "steuerfux-public-v1", "unrelated-cache"], delete: async (key: string) => { deleted.push(key); } },
    fetch: async () => { if (offline) throw new Error("offline"); return new Response("fresh private data", { status: 200 }); }
  });
  vm.runInContext(await readFile(new URL("../public/sw.js", import.meta.url), "utf8"), context);
  return { listeners, puts, stored, deleted, setOffline: () => { offline = true; }, activated: () => activated };
}

test("service worker never persists private pages, RSC, APIs, PDFs, receipts, Supabase requests or writes", async () => {
  const app = await worker();
  for (const [url, mode, method] of [
    ["https://app.example/dashboard", "navigate", "GET"],
    ["https://app.example/rechnungen", "navigate", "GET"],
    ["https://app.example/ausgaben?_rsc=123", "cors", "GET"],
    ["https://app.example/api/invoices/123/pdf", "cors", "GET"],
    ["https://app.example/receipts/private.jpg", "cors", "GET"],
    ["https://project.supabase.co/rest/v1/trips", "cors", "GET"],
    ["https://app.example/ausgaben/neu", "cors", "POST"]
  ]) {
    let response: Promise<Response> | undefined;
    app.listeners.get("fetch")?.({ request: { url, mode, method }, respondWith: (value) => { response = value; } });
    if (mode === "navigate") assert.equal(await (await response!).text(), "fresh private data");
    else assert.equal(response, undefined);
  }
  assert.deepEqual(app.puts, []);
  assert.equal(app.listeners.has("sync"), false);
});

test("offline navigation returns only the generic offline document; updates clean only this app's public cache", async () => {
  const app = await worker();
  let installing: Promise<unknown> | undefined;
  app.listeners.get("install")?.({ waitUntil: (value) => { installing = value; } });
  await installing;
  assert.equal(app.puts.length, 5);
  assert.ok(app.puts.every((path) => path === "/offline.html" || path.startsWith("/icons/")));
  app.stored.set("/offline.html", new Response("Keine Internetverbindung"));
  app.setOffline();
  let response: Promise<Response> | undefined;
  app.listeners.get("fetch")?.({ request: { method: "GET", mode: "navigate", url: "https://app.example/dashboard" }, respondWith: (value) => { response = value; } });
  assert.equal(await (await response!).text(), "Keine Internetverbindung");
  let activating: Promise<unknown> | undefined;
  app.listeners.get("activate")?.({ waitUntil: (value) => { activating = value; } });
  await activating;
  assert.deepEqual(app.deleted, ["steuerfux-public-old"]);
  assert.equal(app.activated(), 0);
  app.listeners.get("message")?.({ data: { type: "ACTIVATE_UPDATE" } });
  assert.equal(app.activated(), 1);
});
