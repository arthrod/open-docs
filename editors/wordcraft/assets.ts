/**
 * WordCraft's browser build, served from R2 (server-side module).
 *
 * WordCraft (storytold/wordcraft) is a Rust word processor; its release ships
 * `wordcraft-web-<v>.zip`, a static site: wasm-bindgen glue (.js), one eframe
 * snippet and the app as a ~60 MB .wasm, which is over the size a static asset
 * may have. `scripts/seed-r2.ts` downloads the pinned release, checks it
 * against the SHA-256 below (from the release's SHA256SUMS.txt) and stores the
 * three runtime files gzipped. They are streamed as stored, with
 * `content-encoding: gzip` (22 MB on the wire for the wasm) and an immutable
 * cache header: the names carry content hashes, as HOSTING.md recommends.
 */
import { WORDCRAFT_GLUE, WORDCRAFT_SNIPPET, WORDCRAFT_VERSION, WORDCRAFT_WASM } from "./prefetch.ts";

export { WORDCRAFT_BASE } from "./prefetch.ts";

export const WORDCRAFT_ZIP_URL =
  `https://github.com/storytold/wordcraft/releases/download/v${WORDCRAFT_VERSION}/wordcraft-web-${WORDCRAFT_VERSION}.zip`;
export const WORDCRAFT_ZIP_SHA256 = "3daa7c2d1f209a7eeb2527fcefa3fe31e875848fb1970d68f54edae55fe0bc9f";

/** Runtime files (paths relative to the zip's site folder) and their types. */
export const WORDCRAFT_FILES: Record<string, string> = {
  [WORDCRAFT_GLUE]: "text/javascript; charset=utf-8",
  [WORDCRAFT_WASM]: "application/wasm",
  [WORDCRAFT_SNIPPET]: "text/javascript; charset=utf-8",
};

export const wordcraftKey = (path: string) => `wordcraft/${WORDCRAFT_VERSION}/${path}.gz`;

/** Handler body for `GET /vendor/wordcraft/<version>/<path>`. */
export async function serveWordcraft(path: string, files: R2Bucket): Promise<Response> {
  const type = Object.hasOwn(WORDCRAFT_FILES, path) ? WORDCRAFT_FILES[path] : undefined;
  const stored = type ? await files.get(wordcraftKey(path)) : null;
  if (!type || !stored) return new Response("not found", { status: 404 });
  return new Response(stored.body, {
    encodeBody: "manual",
    headers: {
      "content-type": type,
      "content-encoding": "gzip",
      "cache-control": "public, max-age=31536000, immutable",
      "timing-allow-origin": "*",
    },
  });
}
