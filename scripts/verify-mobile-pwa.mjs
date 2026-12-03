import assert from "node:assert/strict";

// Read-only HTTP smoke test. Run against a local production server, without cookies.
const base = process.argv[2] ?? "http://127.0.0.1:3146";
const get = (path) => fetch(new URL(path, base), { redirect: "manual", signal: AbortSignal.timeout(15000) });
const response = await get("/manifest.webmanifest");
assert.equal(response.status, 200);
assert.match(response.headers.get("content-type"), /manifest\+json/);
const manifest = await response.json();
assert.equal(manifest.name, "Steuerfux"); assert.equal(manifest.display, "standalone");
for (const icon of [...manifest.icons, { src: "/icons/apple-touch-icon.png" }]) {
  const image = await get(icon.src); assert.equal(image.status, 200); assert.match(image.headers.get("content-type"), /image\/png/);
}
const sw = await get("/sw.js");
assert.equal(sw.status, 200); assert.match(sw.headers.get("content-type"), /javascript/);
assert.match(sw.headers.get("cache-control"), /no-store/); assert.equal(sw.headers.get("service-worker-allowed"), "/");
const offline = await get("/offline.html");
assert.equal(offline.status, 200); assert.match(await offline.text(), /Keine Internetverbindung/);
for (const path of ["/dashboard", "/ausgaben/neu", "/fahrten-reisen/neu?template=probe", "/rechnungen/neu"]) {
  const protectedResponse = await get(path);
  assert.equal(protectedResponse.status, 307);
  const destination = new URL(protectedResponse.headers.get("location"), base);
  assert.equal(destination.pathname, "/login"); assert.equal(destination.searchParams.get("returnTo"), path);
  assert.match(protectedResponse.headers.get("cache-control"), /no-store/);
}
const login = await get("/login?returnTo=%2Fausgaben%2Fneu");
assert.equal(login.status, 200);
const html = await login.text();
assert.match(html, /href="\/manifest.webmanifest"/);
assert.match(html, /viewport-fit=cover/);
assert.match(html, /\/icons\/apple-touch-icon.png/);
assert.match(html, /name="returnTo"[^>]*value="\/ausgaben\/neu"/);
assert.match(login.headers.get("cache-control"), /no-store/);
console.log("PWA HTTP: manifest, PNG icons, service-worker headers, offline document, login metadata and four protected deep links passed. No writes or authenticated requests were made.");
