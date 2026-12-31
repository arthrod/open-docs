/**
 * Where Plate's .docx exporter bundle (tools/plate-docx-io) is loaded from and
 * its SRI hash. Plain constants so the server (import map) and the browser
 * (lib/plate-docx.ts) share them.
 */
export const DOCX_IO_URL =
  "https://cdn.jsdelivr.net/gh/arthrod/open-docs@5cbcd24897fc74952224eca5d9cce6a03b5075c0/tools/plate-docx-io/dist/docx-io.js";
export const DOCX_IO_SRI = "sha384-dF421Y9XNBtWMJibv82zIeKH7K68EQAkNfY9pSMbXZunk1GasPN/B0Ea8H9ylgia";
