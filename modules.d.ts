declare module "*.md" {
  const text: string;
  export default text;
}
declare module "*.wasm" {
  const module: WebAssembly.Module;
  export default module;
}
/** editors/wordcraft/prefetch.ts is a browser module; the Worker imports its constants. */
declare const window: any;
/** A secret, so `wrangler types` does not know it. */
interface Env {
  OPENROUTER_API_KEY?: string;
}
