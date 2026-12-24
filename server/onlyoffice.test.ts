import { test } from "vitest";
import { assertEquals } from "../scripts/assert.ts";
import { onlyofficeTarget } from "./onlyoffice.ts";
import { zipFileKey } from "./zip-mirror.ts";

test("onlyoffice: converter and editor paths go to their own archives", () => {
  const x = onlyofficeTarget("/vendor/onlyoffice/9.3.2-3/x2t/x2t.wasm")!;
  assertEquals([x.archive.url.includes("onlyoffice-x2t-wasm"), x.file], [true, "x2t.wasm"]);
  const e = onlyofficeTarget("/vendor/onlyoffice/9.3.2-3/web-apps/apps/api/documents/api.js")!;
  assertEquals([e.archive.url.includes("onlyoffice-editor"), e.file], [true, "web-apps/apps/api/documents/api.js"]);
  assertEquals(e.archive.url.includes("v9.3.2%2B3"), true);
  assertEquals(!!e.archive.index[e.file], true);
  // The address sdkjs builds for a font has a doubled slash.
  const f = onlyofficeTarget("/vendor/onlyoffice/9.3.2-3/fonts//fonts/calibri.ttf")!;
  assertEquals([f.file, !!f.archive.index[f.file]], ["fonts/fonts/calibri.ttf", true]);
});

test("onlyoffice: paths outside the snapshot or climbing out of it are refused", () => {
  assertEquals(onlyofficeTarget("/vendor/onlyoffice/9.9.9/x2t/x2t.js"), undefined);
  assertEquals(onlyofficeTarget("/vendor/onlyoffice/9.3.2-3/../secret"), undefined);
  assertEquals(onlyofficeTarget("/vendor/onlyoffice/9.3.2-3/"), undefined);
});

test("onlyoffice: a malformed escape is refused, not thrown", () => {
  assertEquals(onlyofficeTarget("/vendor/onlyoffice/9.3.2-3/x2t/%c0%af"), undefined);
});

test("zip mirror: two different files never share a storage key", () => {
  assertEquals(zipFileKey("k", "web-apps/apps/api.js") === zipFileKey("k", "web-apps__apps__api.js"), false);
  assertEquals(zipFileKey("k", "fonts/fonts/opens___.ttf"), "zip/k/fonts/fonts/opens___.ttf");
});
