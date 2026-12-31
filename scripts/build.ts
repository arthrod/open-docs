/**
 * Builds what the Worker serves and imports.
 *
 *   dist/       the browser modules of lib/ and editors/, each TypeScript file turned into
 *               JavaScript at its own address (pages and modules import "/lib/kit.ts"). They are
 *               not bundled: the site measures what an editor loads, and a bundle would change it.
 *   generated/  WordCraft's page renderer: the wasm, unpacked, and its glue code.
 */
import { cpSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { gunzipSync } from "node:zlib";
import { build } from "esbuild";

process.chdir(join(import.meta.dirname, ".."));
rmSync("dist", { recursive: true, force: true });

/** Modules only the Worker or the tests use. */
const serverOnly = (f: string) =>
  /\.test\.ts$|\/shell\.ts$|^editors\/index\.ts$|^editors\/cite-check\/fixture\.ts$|^editors\/wordcraft\/(assets|render)\.ts$/.test(f);

const files = globSync("{lib,editors}/**/*.{ts,tsx,js,svg}").filter((f) => !serverOnly(f));
const code = files.filter((f) => /\.tsx?$/.test(f));
await build({
  entryPoints: code,
  outdir: "dist",
  outbase: ".",
  bundle: false,
  jsx: "automatic",
  target: "es2022",
  legalComments: "none",
  // Keep each file's own name, .ts included.
  write: false,
}).then(({ outputFiles }) => {
  const byName = new Map(outputFiles.map((o) => [o.path, o.text]));
  for (const f of code) {
    const js = byName.get(join(process.cwd(), "dist", f.replace(/\.tsx?$/, ".js")));
    if (js === undefined) throw new Error(`no output for ${f}`);
    mkdirSync(dirname(join("dist", f)), { recursive: true });
    writeFileSync(join("dist", f), js);
  }
});
for (const f of files) if (!code.includes(f)) cpSync(f, join("dist", f), { recursive: true });

// Cloudflare would label .ts files as video.
writeFileSync("dist/_headers", `/lib/*
  Access-Control-Allow-Origin: *
/editors/*
  Access-Control-Allow-Origin: *
${code.map((f) => f.endsWith("x") ? "/*.tsx" : "/*.ts").filter((p, i, a) => a.indexOf(p) === i).map((p) => `${p}\n  Content-Type: text/javascript; charset=utf-8`).join("\n")}
`);

const RENDERER = "tools/wordcraft-render/dist";
mkdirSync("generated", { recursive: true });
writeFileSync("generated/wc_render_bg.wasm", gunzipSync(readFileSync(`${RENDERER}/wc_render_bg.wasm.gz`)));
// The glue keeps the first wasm instance for good. A render that traps leaves that instance
// unusable, so here initSync always makes a new one.
const glue = readFileSync(`${RENDERER}/wc_render.js`, "utf8");
const once = /function initSync\(module\) \{\n\s*if \(wasm !== undefined\) return wasm;\n/;
if (!once.test(glue)) throw new Error("wc_render.js changed: initSync is not where the build expects it");
writeFileSync("generated/wc_render.js", glue.replace(once, "function initSync(module) {\n")
  // Its default export finds the wasm by address, which a Worker has no use for.
  .replace("new URL('wc_render_bg.wasm', import.meta.url)", "undefined"));
cpSync(`${RENDERER}/wc_render.d.ts`, "generated/wc_render.d.ts");
console.log(`dist/: ${files.length} files; generated/: WordCraft's renderer`);
