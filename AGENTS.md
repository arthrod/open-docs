# open-docs

A Cloudflare Worker (`index.ts`, Hono) that serves the .docx editor bench at editors.benchmarks.law.

- `lib/` and `editors/*/main.ts` run in the browser. `scripts/build.ts` turns each file into JavaScript at its
  own address, unbundled: the site measures what an editor loads. They import each other by served path
  (`/lib/kit.ts`) and packages from esm.sh or jsDelivr, always pinned.
- `lib/report.ts` is loaded as a classic script: no imports or exports.
- `server/` and `editors/*/shell.ts` run in the Worker. Bindings: `FILES` (R2), `DB` (D1), two rate limiters,
  and the secret `OPENROUTER_API_KEY`. Stream large files; a Worker has 128 MB of memory.
- The OpenDoc snapshot in R2 cannot be downloaded again: its site has moved on. Never delete it.
- editors-arena embeds `/e/<slug>?embed=1` (`lib/embed.ts`). Keep that route working.
- Keep `/api/registry.json`, `/api/shells/<slug>`, `/lib/*` and `/editors/*` available for
  open-docs-viewer. The viewer still imports the registry and shells from Val Town; see the
  open prerequisites in [the cutover checklist](CHECKLIST.md#6-viewer-cutover).
- A document sent to a model is sent whole, never cut.
- Before a change goes out: `pnpm run typecheck && pnpm test`. `pnpm run deploy` does both, then deploys.
