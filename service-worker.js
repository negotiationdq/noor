/* نور — service worker. Scope: /noor/ only. Never touches the host root. */

const VERSION = "noor-v1";
const SHELL = `${VERSION}-shell`;
const RUNTIME = `${VERSION}-runtime`;

const SHELL_URLS = [
  "/noor/",
  "/noor/index.html",
  "https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cairo:wght@400;600;700;800&display=swap",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await Promise.all(
        SHELL_URLS.map(async (url) => {
          try {
            await cache.add(new Request(url, { cache: "reload" }));
          } catch {
            /* fonts or a route may fail; the shell is what matters */
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("noor-") && !k.startsWith(VERSION))
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Only ever handle things inside our own scope.
  if (url.origin === self.location.origin && !url.pathname.startsWith("/noor/")) return;

  // Navigations: network first, fall back to the نور page itself, never "/".
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          if (res && res.ok) {
            const cache = await caches.open(SHELL);
            cache.put("/noor/", res.clone()).catch(() => {});
          }
          return res;
        } catch {
          const shell = await caches.open(SHELL);
          const hit =
            (await shell.match("/noor/index.html")) ||
            (await shell.match("/noor/")) ||
            (await shell.match(req));
          if (hit) return hit;
          return new Response(
            "<!doctype html><meta charset=utf-8><title>نور</title><body style=\"font-family:system-ui;padding:2rem;text-align:center\"><h1>نور</h1><p>أنت غير متصل، افتح التطبيق مرة تانية لما النت يرجع.</p></body>",
            { headers: { "Content-Type": "text/html; charset=utf-8" } },
          );
        }
      })(),
    );
    return;
  }

  // Same-origin files under /noor/: cache first, then network.
  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(RUNTIME);
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      })(),
    );
    return;
  }

  // Cross-origin (fonts): stale-while-revalidate, cached so offline text still looks right.
  event.respondWith(
    (async () => {
      const cache = await caches.open(RUNTIME);
      const hit = await cache.match(req);
      const network = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone()).catch(() => {});
          return res;
        })
        .catch(() => null);
      return hit || (await network) || new Response("", { status: 504 });
    })(),
  );
});
