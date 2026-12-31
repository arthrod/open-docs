import { expect, test } from "vitest";
import { assertEquals } from "../scripts/assert.ts";
import { mirrorTarget, serveMirror } from "./site-mirror.ts";

test("mirror: a snapshot path maps to the same path on the mirrored site", () => {
  assertEquals(mirrorTarget("/vendor/opendoc/2026-11-05/editor.html"), { site: "opendoc", file: "editor.html", upstream: "https://opendoc.casualoffice.org/editor.html" });
  assertEquals(mirrorTarget("/vendor/opendoc/2026-11-05/src/app/main.mjs")?.upstream, "https://opendoc.casualoffice.org/src/app/main.mjs");
});

test("mirror: another snapshot, another site, or a climbing or encoded path is refused", () => {
  assertEquals(mirrorTarget("/vendor/opendoc/2026-11-06/editor.html"), null);
  assertEquals(mirrorTarget("/vendor/other/2026-11-05/editor.html"), null);
  assertEquals(mirrorTarget("/vendor/opendoc/2026-11-05/../x.js"), null);
  assertEquals(mirrorTarget("/vendor/opendoc/2026-11-05/a%2fb.js"), null);
  assertEquals(mirrorTarget("/vendor/opendoc/2026-11-05/"), null);
});

test("site mirror: only the sister site may say the page is shown under its origin", async () => {
  const { pageOrigin } = await import("./site-mirror.ts");
  const own = "https://editors.benchmarks.law";
  expect(pageOrigin(own, undefined)).toBe(own);
  expect(pageOrigin(own, "https://viewers.benchmarks.law")).toBe("https://viewers.benchmarks.law");
  expect(pageOrigin(own, "https://viewers.benchmarks.law/eo1")).toBe("https://viewers.benchmarks.law/eo1");
  for (const bad of ["https://evil.example", "https://viewers.benchmarks.law.evil.example", "https://viewers.benchmarks.law/a/b", "https://viewers.benchmarks.law/..", "https://viewers.benchmarks.law@evil.example"]) {
    expect(pageOrigin(own, bad), `accepted ${bad}`).toBe(own);
  }
});

/** An R2 bucket in memory: the two calls the mirrors make. */
const bucket = (files: Record<string, string>) => ({
  get: async (key: string) => key in files ? new Response(files[key]) : null,
  put: async (key: string, bytes: Uint8Array) => void (files[key] = new TextDecoder().decode(bytes)),
}) as unknown as R2Bucket;

test("site mirror: the frozen snapshot is read from storage and never from the site, which has changed", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = () => { throw new Error("asked the live site"); };
  try {
    const files = bucket({
      "mirror/opendoc/2026-11-05/pkg/a.js": "engine",
      "mirror/opendoc/2026-11-05/editor.html": '<head><script type="importmap">{"x":"./pkg/a.js"}</script></head>',
    });
    const script = await serveMirror("/vendor/opendoc/2026-11-05/pkg/a.js", "https://here", files);
    assertEquals([script.status, await script.text(), script.headers.get("cache-control")], [200, "engine", "public, max-age=31536000, immutable"]);
    const page = await (await serveMirror("/vendor/opendoc/2026-11-05/editor.html", "https://here", files)).text();
    assertEquals(page.includes('"x":"https://here/vendor/opendoc/2026-11-05/pkg/a.js"'), true);
    assertEquals((await serveMirror("/vendor/opendoc/2026-11-05/pkg/b.js", "https://here", files)).status, 404);
  } finally {
    globalThis.fetch = real;
  }
});

test("site mirror: the docs.plus demo's script keeps a picture it does not know", async () => {
  const { docsPlusKeepPictures, MIRRORS } = await import("./site-mirror.ts");
  const built = "wue=async(e,t)=>{let n=yue[bue(q9(e))];if(!n)throw Error(`Image (${t}) is not part of the bundled media set`);return new URL(n,Q9()).href}";
  const out = docsPlusKeepPictures(built);
  expect(out).not.toContain("throw Error");
  expect(out).toContain('if(!n)return URL.createObjectURL(new Blob([q9(e)],{type:t||"image/png"}));return new URL(n,Q9()).href}');
  expect(docsPlusKeepPictures("let a=1;")).toBe("let a=1;");
  // The rewritten script has an address of its own; the other demos' pages keep theirs.
  const page = '<head></head><script type="module" src="./assets/index-abc.js"></script>';
  expect(MIRRORS["docs-plus"].page!("index.html", page, "")).toContain('src="./assets/index-abc.js?pictures=2"');
  expect(MIRRORS["genoffice"].page!("index.html", page, "")).toContain('src="./assets/index-abc.js"');
  expect(MIRRORS["genoffice"].script).toBeFalsy();
});

test("site mirror: storage that cannot be read falls back to the site, but never for the frozen snapshot", async () => {
  const { mirrorBase } = await import("./site-mirror.ts");
  const real = globalThis.fetch;
  const broken = { get: () => Promise.reject(new Error("R2")), put: () => Promise.reject(new Error("R2")) } as unknown as R2Bucket;
  let asked = 0;
  globalThis.fetch = async () => (asked++, new Response("engine"));
  try {
    const res = await serveMirror(`${mirrorBase("genoffice")}a.css`, "https://here", broken);
    assertEquals([res.status, await res.text(), asked], [200, "engine", 1]);
    const said = await serveMirror("/vendor/opendoc/2026-11-05/pkg/a.js", "https://here", broken).then(() => "", (e) => e.message);
    assertEquals([said, asked], ["R2", 1]);
  } finally {
    globalThis.fetch = real;
  }
});
