import { gzipSync } from "node:zlib";
import { expect, test, vi } from "vitest";
import { WORDCRAFT_FILES, serveWordcraft, wordcraftKey } from "./assets.ts";
import { WORDCRAFT_GLUE, WORDCRAFT_SNIPPET, WORDCRAFT_VERSION, WORDCRAFT_WASM } from "./prefetch.ts";

test("the R2 manifest covers every browser runtime asset with its serving type", () => {
  expect(WORDCRAFT_FILES).toEqual({
    [WORDCRAFT_GLUE]: "text/javascript; charset=utf-8",
    [WORDCRAFT_SNIPPET]: "text/javascript; charset=utf-8",
    [WORDCRAFT_WASM]: "application/wasm",
  });
  expect(wordcraftKey(WORDCRAFT_SNIPPET)).toBe(`wordcraft/${WORDCRAFT_VERSION}/${WORDCRAFT_SNIPPET}.gz`);
});

test("unlisted paths return 404 without reading storage", async () => {
  const get = vi.fn();
  const files = { get } as unknown as R2Bucket;
  for (const path of ["missing.wasm", "constructor"]) {
    expect((await serveWordcraft(path, files)).status).toBe(404);
  }
  expect(get).not.toHaveBeenCalled();
});

test("a known asset missing from R2 returns 404", async () => {
  const get = vi.fn().mockResolvedValue(null);
  const files = { get } as unknown as R2Bucket;
  expect((await serveWordcraft(WORDCRAFT_WASM, files)).status).toBe(404);
  expect(get).toHaveBeenCalledExactlyOnceWith(`wordcraft/${WORDCRAFT_VERSION}/${WORDCRAFT_WASM}.gz`);
});

test("a stored asset is streamed as gzip with its media type and cache headers", async () => {
  const compressed = gzipSync("synthetic asset payload");
  const body = new Response(new Uint8Array(compressed)).body;
  const files = { get: vi.fn().mockResolvedValue({ body }) } as unknown as R2Bucket;

  const res = await serveWordcraft(WORDCRAFT_WASM, files);

  expect(res.status).toBe(200);
  expect(res.body).toBe(body);
  expect(res.headers.get("content-type")).toBe("application/wasm");
  expect(res.headers.get("content-encoding")).toBe("gzip");
  expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  expect(res.headers.get("timing-allow-origin")).toBe("*");
  expect(Buffer.from(await res.arrayBuffer())).toEqual(compressed);
});
