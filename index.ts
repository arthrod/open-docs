/**
 * open-docs — a bench of open-source document editors, served by a Cloudflare Worker.
 *
 * Each editor lives in its own folder under `editors/<slug>/` and gets a route
 * from `server/router.ts`. `/` is the comparison page: every editor with its
 * measured startup time, memory and download size.
 */
import { Hono } from "hono";
import { cors } from "hono/cors";
import { editors, vendorNote } from "./server/registry.ts";
import { mountShared, registerEditor } from "./server/router.ts";
import { landingPage } from "./server/landing.ts";
import { blogIndex, blogPost } from "./server/blog.ts";
import { shells } from "./editors/index.ts";
import { fixtureMarkerFreeDocx, fixtureBriefDocx, fixtureSourcesText } from "./editors/cite-check/fixture.ts";
import { ICONS_VERSION } from "./editors/docen/assets.ts";
import { serveWordcraft, WORDCRAFT_BASE } from "./editors/wordcraft/assets.ts";
import { serveVendored } from "./server/npm-vendor.ts";
import { pageOrigin, serveMirror, TRIAL_DEMOS } from "./server/site-mirror.ts";
import { serveOnlyoffice } from "./server/onlyoffice.ts";
import { clientEncodings } from "./server/zip-mirror.ts";

const app = new Hono<{ Bindings: Env }>();

// Other sites (viewers.benchmarks.law, the measurement scripts) read these files and samples.
const readable = cors({ origin: "*", allowMethods: ["GET", "HEAD"] });
app.use("*", (c, next) => c.req.method === "GET" || c.req.method === "HEAD" ? readable(c, next) : next());

// Shared API: sample docx, import, export, agent, metrics.
mountShared(app);

// cite-check fixtures, built here (same writer as /api/sample.docx).
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
app.get("/api/cite-check/appellate-brief.docx", (c) =>
  new Response(new Uint8Array(fixtureBriefDocx()), {
    headers: { "content-type": DOCX_MIME, "cache-control": "public, max-age=300" },
  }));
app.get("/api/cite-check/marker-free.docx", (c) =>
  new Response(new Uint8Array(fixtureMarkerFreeDocx()), {
    headers: { "content-type": DOCX_MIME, "cache-control": "public, max-age=300" },
  }));
app.get("/api/cite-check/sources.txt", (c) =>
  c.text(fixtureSourcesText));

for (const shell of shells) registerEditor(app, shell);

/**
 * Fluent SVG icons as JS string modules — what Vite's `?raw` would produce.
 * docen's import map points esm.sh's icon modules here (editors/docen/assets.ts).
 */
app.get("/api/svg-raw/:file", async (c) => {
  const file = c.req.param("file");
  if (!/^[a-z0-9_]+\.svg$/.test(file)) return c.text("bad icon name", 400);
  const res = await fetch(`https://cdn.jsdelivr.net/npm/@fluentui/svg-icons@${ICONS_VERSION}/icons/${file}`);
  if (!res.ok) return c.text(`icon ${file}: upstream ${res.status}`, 502);
  return new Response(`export default ${JSON.stringify(await res.text())};\n`, {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": "public, max-age=31536000, immutable",
      "access-control-allow-origin": "*",
    },
  });
});

// Pinned npm packages that must come from this origin (server/npm-vendor.ts).
app.get("/vendor/npm/*", (c) => serveVendored(c.req.path));
// Dated snapshots of engines published only as a website (server/site-mirror.ts).
app.get("/vendor/opendoc/*", (c) =>
  serveMirror(c.req.path, pageOrigin(new URL(c.req.url).origin, c.req.query("od-at")), c.env.FILES));
for (const demo of TRIAL_DEMOS) {
  app.get(`/vendor/${demo}/*`, (c) => serveMirror(c.req.path, new URL(c.req.url).origin, c.env.FILES));
}
app.get("/vendor/onlyoffice/*", (c) => serveOnlyoffice(c.req.path, clientEncodings(c.req.raw), c.env.FILES));

// WordCraft's wasm build (editors/wordcraft/assets.ts).
app.get(`${WORDCRAFT_BASE}*`, (c) => serveWordcraft(c.req.path.slice(WORDCRAFT_BASE.length), c.env.FILES));

// /lib/* and /editors/* are static assets (scripts/build.ts) and never reach this Worker.

// For viewers.benchmarks.law, which shows the same engines: the registry, and each page's markup,
// which has to be the same version as the adapter it loads from here.
app.get("/api/registry.json", (c) => c.json(editors.map((e) => ({ ...e, vendorNote: vendorNote(e.slug) ?? null }))));
app.get("/api/shells/:slug", (c) => {
  const shell = shells.find((s) => s.slug === c.req.param("slug"));
  return shell ? c.json(shell) : c.json({ error: "unknown editor" }, 404);
});

app.get("/", (c) => c.html(landingPage(editors)));

app.get("/blog", (c) => c.html(blogIndex()));
app.get("/blog/", () => new Response(null, { status: 302, headers: { Location: "/blog" } }));
app.get("/blog/:slug", async (c) => {
  const html = await blogPost(c.req.param("slug"));
  return html ? c.html(html) : c.notFound();
});

app.get("/source", (c) => c.redirect("https://github.com/arthrod/open-docs"));

app.onError((err, c) => {
  console.error(err);
  return c.text("Internal error", 500);
});

export default app;
