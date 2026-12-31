import { test } from "vitest";
import { assertEquals } from "../scripts/assert.ts";
import { editors } from "../server/registry.ts";
import { shells } from "./index.ts";

// Shells are plain objects (a second site imports them too), so their shape is checked here
// instead of by a type at each declaration.
test("every wired editor's shell has the fields the routes and the viewer site read", () => {
  for (const typed of shells) {
    const shell = typed as unknown as Record<string, unknown>;
    const slug = typed.slug;
    const bad: string[] = [];
    for (const field of ["entry", "body", "title"]) if (typeof shell[field] !== "string" || !shell[field]) bad.push(field);
    if (shell.head !== undefined && typeof shell.head !== "string") bad.push("head");
    if (typeof shell.entry === "string" && !shell.entry.startsWith(`/editors/${slug}/`)) bad.push("entry path");
    for (const [k, v] of Object.entries((shell.importMap ?? {}) as Record<string, unknown>)) if (typeof v !== "string" || !v) bad.push(`importMap[${k}]`);
    if (shell.sameOrigin !== undefined && typeof shell.sameOrigin !== "boolean") bad.push("sameOrigin");
    assertEquals(bad, [], `editors/${slug}/shell.ts`);
  }
});

test("no editor is served twice", () => {
  assertEquals(new Set(shells.map((s) => s.slug)).size, shells.length);
});

test("every editor in the registry has a page, and every page is in the registry", () => {
  const sorted = (xs: { slug: string }[]) => xs.map((x) => x.slug).sort((a, b) => a.localeCompare(b));
  assertEquals(sorted(shells), sorted(editors));
});
