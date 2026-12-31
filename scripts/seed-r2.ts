/**
 * Puts the engine files this site cannot fetch on demand into R2.
 *
 *   node scripts/seed-r2.ts --remote wordcraft
 *   node scripts/seed-r2.ts --remote opendoc <folder of the 2026-11-05 snapshot>
 *
 * `--local` fills the storage `wrangler dev` uses instead. The other engines' files (OnlyOffice,
 * the editors trial's demos) are fetched from their pinned release the first time they are asked for.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { globSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { unzipSync } from "fflate";
import wranglerPackage from "wrangler/package.json" with { type: "json" };
import { WORDCRAFT_FILES, WORDCRAFT_ZIP_SHA256, WORDCRAFT_ZIP_URL, wordcraftKey } from "../editors/wordcraft/assets.ts";
import { WORDCRAFT_VERSION } from "../editors/wordcraft/prefetch.ts";

const [where, what, folder] = process.argv.slice(2);
if (!["--local", "--remote"].includes(where)) throw new Error("say --local or --remote");
const work = mkdtempSync(join(tmpdir(), "open-docs-seed-"));
const objects: Array<{ key: string; file: string }> = [];

if (what === "wordcraft") {
  const res = await fetch(WORDCRAFT_ZIP_URL);
  if (!res.ok) throw new Error(`WordCraft release: ${res.status}`);
  const zip = new Uint8Array(await res.arrayBuffer());
  const digest = createHash("sha256").update(zip).digest("hex");
  if (digest !== WORDCRAFT_ZIP_SHA256) throw new Error(`WordCraft release checksum mismatch: ${digest}`);
  const root = `wordcraft-web-${WORDCRAFT_VERSION}/`;
  const files = unzipSync(zip, { filter: (f) => f.name.slice(root.length) in WORDCRAFT_FILES });
  for (const [i, path] of Object.keys(WORDCRAFT_FILES).entries()) {
    const bytes = files[root + path];
    if (!bytes) throw new Error(`WordCraft's release is missing ${path}`);
    const file = join(work, String(i));
    writeFileSync(file, gzipSync(bytes, { level: 9 }));
    objects.push({ key: wordcraftKey(path), file });
  }
} else if (what === "opendoc" && folder) {
  for (const f of globSync("**/*", { cwd: folder, withFileTypes: true })) {
    if (!f.isFile()) continue;
    const file = resolve(f.parentPath, f.name);
    objects.push({ key: `mirror/opendoc/2026-11-05/${file.slice(resolve(folder).length + 1)}`, file });
  }
} else throw new Error("say wordcraft, or opendoc and its folder");

mkdirSync(work, { recursive: true });
const list = join(work, "list.json");
writeFileSync(list, JSON.stringify(objects));
const wrangler = fileURLToPath(new URL(wranglerPackage.bin.wrangler, import.meta.resolve("wrangler/package.json")));
execFileSync(process.execPath, [wrangler, "r2", "bulk", "put", "open-docs-files", "--filename", list, where], { stdio: "inherit" });
rmSync(work, { recursive: true });
console.log(`${objects.length} objects`);
