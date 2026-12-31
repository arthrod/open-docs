import { test } from "vitest";
import { assertEquals } from "../scripts/assert.ts";
import { AGENT_MODEL, modelsFor, runAgent } from "./agent.ts";

const ask = async (document: string, answer: unknown, status = 200) => {
  const sent: any[] = [];
  const fetcher = (async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify(answer), { status });
  }) as unknown as typeof fetch;
  const result = await runAgent({ slug: "folio", document, prompt: "Shorten it", apiKey: "test", fetcher })
    .catch((err: Error) => err);
  return { sent, result };
};
const edit = (finish_reason: string) => ({
  model: "some/model:free",
  choices: [{
    finish_reason,
    message: { content: null, tool_calls: [{ id: "1", function: { name: "edit_document", arguments: '{"markdown":"# New","summary":"Shortened"}' } }] },
  }],
});

test("agent: an edit comes back with the model that made it", async () => {
  const { sent, result } = await ask("# Old", edit("tool_calls"));
  assertEquals(result, { reply: "Shortened", model: "some/model:free", edit: { markdown: "# New", summary: "Shortened" } });
  assertEquals([sent[0].model, sent[0].provider], [AGENT_MODEL, { data_collection: "deny" }]);
});

test("agent: a long document is sent whole, to models that can take it", async () => {
  const long = "word ".repeat(200_000) + "THE END";
  const { sent } = await ask(long, edit("tool_calls"));
  assertEquals(sent[0].messages.at(-1).content.includes(long), true);
  assertEquals("models" in modelsFor(long) && "models" in sent[0], true);
});

test("agent: an answer cut off by the output limit changes nothing", async () => {
  const { result } = await ask("# Old", edit("length"));
  assertEquals(result, { reply: "The model ran out of room before it finished, so I changed nothing. Try a smaller change.", model: "some/model:free" });
});

test("agent: a used-up free allowance is said plainly", async () => {
  const { result } = await ask("# Old", { error: { code: 429, message: "Rate limit exceeded" } }, 429);
  assertEquals((result as Error).message, "the free models are at their limit right now. Try again later.");
});
