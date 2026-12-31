import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      // Browser modules import packages from esm.sh and each other by served path.
      { find: /^https:\/\/esm\.sh\/((?:@[^/]+\/)?[^@/?]+)@[^?]*(\?.*)?$/, replacement: "$1" },
      { find: /^\/(lib|editors)\//, replacement: `${import.meta.dirname}/$1/` },
    ],
  },
  plugins: [{
    // What wrangler does for the Worker: posts as text, wasm as a module.
    name: "worker-modules",
    enforce: "pre",
    load(id) {
      if (id.endsWith(".md")) return `export default ${JSON.stringify(readFileSync(id, "utf8"))}`;
      if (id.endsWith(".wasm")) return "export default undefined";
    },
  }],
  test: { include: ["{lib,server,editors}/**/*.test.ts"] },
});
