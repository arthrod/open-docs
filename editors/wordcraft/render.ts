import wasm from "../../generated/wc_render_bg.wasm";
import { initSync, render_docx } from "../../generated/wc_render.js";

/** Largest .docx the preview endpoints will render at all. */
export const DOCX_PREVIEW_MAX_BYTES = 25 * 1024 * 1024;

/**
 * Render every page of a `.docx` package as PNG byte arrays using headless WordCraft.
 *
 * The render is synchronous wasm. What bounds it is the Worker's CPU limit (`limits.cpu_ms` in
 * wrangler.jsonc): past it the runtime ends the request. Each call starts a new wasm instance, so
 * a document that breaks one render cannot break the next.
 */
export function renderDocxPages(docx: Uint8Array, scale = 1.0): Uint8Array[] {
  if (docx.byteLength > DOCX_PREVIEW_MAX_BYTES) {
    throw new Error(`document too large to render (${docx.byteLength} bytes > ${DOCX_PREVIEW_MAX_BYTES})`);
  }
  initSync({ module: wasm });
  return render_docx(docx, scale);
}
