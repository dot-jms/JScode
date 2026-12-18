// Port forwarding helper for WebTerm. Requests to <app folder>/__vm/<port>/<path> are sent to the app page,
// which opens a real TCP connection to that port inside the VM and returns the HTTP response.
const BASE = new URL("./", self.location).pathname;            // e.g. /JScode/
const PFX = BASE + "__vm/";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(clients.claim()));

const fwd = (port, p) => PFX + port + (p.startsWith("/") ? p : "/" + p);

self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  const m = u.pathname.startsWith(PFX) && u.pathname.slice(PFX.length).match(/^(\d+)(\/.*)?$/);
  if (m) return e.respondWith(proxy(e.request, m[1], (m[2] || "/") + u.search));
  if (!e.clientId) return;
  // Absolute-path request (/style.css) made by a page that is itself served from a VM port.
  e.respondWith((async () => {
    const c = await clients.get(e.clientId);
    const cm = c && c.url && new URL(c.url).pathname.startsWith(PFX) && new URL(c.url).pathname.slice(PFX.length).match(/^(\d+)\//);
    return cm ? proxy(e.request, cm[1], u.pathname + u.search) : fetch(e.request);
  })());
});

async function proxy(req, port, path) {
  const wins = await clients.matchAll({ type: "window", includeUncontrolled: true });
  if (!wins.length) return new Response("WebTerm is not open in a tab, so the VM cannot be reached.", { status: 503 });
  const body = req.method === "GET" || req.method === "HEAD" ? null : await req.arrayBuffer();
  const headers = []; req.headers.forEach((v, k) => headers.push([k, v]));
  const r = await new Promise(res => {
    // Ask every open tab; only the WebTerm app page answers.
    for (const w of wins) { const ch = new MessageChannel(); ch.port1.onmessage = ev => res(ev.data);
      w.postMessage({ type: "vmreq", port: +port, method: req.method, path, headers, body }, [ch.port2]); }
    setTimeout(() => res({ error: "no WebTerm tab answered - keep the WebTerm tab open and reload it once" }), 150000);
  });
  if (r.error) return new Response("Bad gateway: " + r.error + "\n", { status: 502, headers: { "content-type": "text/plain" } });
  const h = new Headers();
  for (const [k, v] of r.headers) {
    if (/^(transfer-encoding|connection|keep-alive|content-length|content-encoding|set-cookie)$/i.test(k)) continue;
    let val = v;
    if (/^location$/i.test(k)) {
      const x = v.match(/^https?:\/\/[^/]+(\/.*)?$/i);
      val = x ? fwd(port, x[1] || "/") : v.startsWith("/") && !v.startsWith("//") ? fwd(port, v) : v;
    }
    try { h.append(k, val); } catch (_) {}
  }
  let out = r.body;
  if (/text\/html/i.test(h.get("content-type") || "")) {
    const t = new TextDecoder().decode(out).replace(/(\s(?:href|src|action)\s*=\s*["']?)\/(?!\/)/gi, "$1" + PFX + port + "/");
    out = new TextEncoder().encode(t);
  }
  const nobody = r.status === 204 || r.status === 304 || req.method === "HEAD";
  return new Response(nobody ? null : out, { status: r.status, statusText: r.statusText, headers: h });
}
