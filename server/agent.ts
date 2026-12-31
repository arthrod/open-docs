/**
 * The document agent, server-side.
 *
 * A chat-completions loop with tool calls, through OpenRouter's free models. The
 * only tool edits the document the user has open, so the model can act on that
 * document and nothing else.
 *
 * The browser sends the document as markdown and applies the returned edit
 * through the editor's own API (see lib/ui.ts → adapter.applyMarkdown).
 */
const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

/** OpenRouter's router over its free models; the reply names the one that answered. */
export const AGENT_MODEL = "openrouter/free";
/** What that router takes, in tokens: the document read and the new one written. */
const ROUTER_CONTEXT_TOKENS = 200_000;
/** Free models that take 1,048,576 and 1,000,000 tokens, tried in order for a longer document. */
const LONG_MODELS = ["z-ai/glm-5.3:free", "nvidia/nemotron-3-ultra-550b-a55b:free"];
/** About four characters to a token (English). */
const tokens = (text: string) => Math.ceil(text.length / 4);

/**
 * Which models to ask. The whole document always goes to the model, and an edit returns the whole
 * document, so it is counted twice, with room left for the instructions, the chat and reasoning.
 */
export function modelsFor(document: string): { model: string } | { models: string[] } {
  return tokens(document) * 2 + 40_000 <= ROUTER_CONTEXT_TOKENS ? { model: AGENT_MODEL } : { models: LONG_MODELS };
}

const SYSTEM = `You are the writing assistant built into a word processor.

The user has a Word (.docx) document open. You receive it as markdown inside
<document> tags. You can talk with the user, and you can CHANGE the document by
calling the edit_document tool.

When the user asks for any change — write, draft, rewrite, shorten, expand,
translate, restructure, fix, format, add or remove content — call
edit_document with the COMPLETE new document. It replaces the whole document,
so include every part you are keeping, not just the changed part.

If the document is empty and the user asks you to write something, write it
and call edit_document. If the user only asks a question about the document,
answer in plain text and do not call the tool.

Markdown you may use (the editors understand exactly these):
- "# " title, "## " heading, "### " sub-heading
- "- " bullet items (indent two spaces per nesting level)
- blank line between paragraphs
- **bold** and *italic* inside a line
Do not use tables, links, images, HTML, numbered lists or code fences.

Keep the author's voice and existing structure unless asked otherwise. In the
tool's summary, say in one short sentence what you changed.`;

const TOOLS = [{
  type: "function" as const,
  function: {
    name: "edit_document",
    description:
      "Replace the open document with new content. Use for every requested change. The editor applies it immediately and the user can undo.",
    parameters: {
      type: "object",
      properties: {
        markdown: {
          type: "string",
          description: "The full new document, in the limited markdown described in the instructions.",
        },
        summary: {
          type: "string",
          description: "One short sentence describing the change, e.g. 'Shortened the risks section to three bullets'.",
        },
      },
      required: ["markdown", "summary"],
      additionalProperties: false,
    },
  },
}];

export interface AgentResult {
  reply: string;
  model?: string;
  edit?: { markdown: string; summary: string };
}

type Msg = Record<string, unknown>;

interface Completion {
  model?: string;
  error?: { message?: string; code?: number };
  choices?: Array<{
    finish_reason?: string;
    message: {
      content?: string | null;
      tool_calls?: Array<{ id: string; function?: { name?: string; arguments: string } }>;
    };
  }>;
}

async function complete(apiKey: string, models: ReturnType<typeof modelsFor>, messages: Msg[], fetcher: typeof fetch) {
  const res = await fetcher(ENDPOINT, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json", "x-title": "open-docs" },
    body: JSON.stringify({
      ...models,
      messages,
      tools: TOOLS,
      tool_choice: "auto",
      // Visitors open their own documents here: only providers that do not train on them or store them for
      // other uses. Some may still hold a prompt for a while to detect abuse: only the OpenRouter account's own "ZDR only"
      // setting rules those out.
      provider: { data_collection: "deny" },
    }),
  });
  const body = await res.json<Completion>().catch((): Completion => ({}));
  const status = res.ok ? body.error?.code : res.status;
  if (status === 429) throw new Error("the free models are at their limit right now. Try again later.");
  const choice = body.choices?.[0];
  if (!res.ok || body.error || !choice) {
    throw new Error(`the model service answered ${status ?? res.status}${body.error?.message ? `: ${body.error.message}` : ""}`);
  }
  return { model: body.model, choice };
}

export async function runAgent(opts: {
  slug: string;
  document: string;
  prompt: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  apiKey: string;
  fetcher?: typeof fetch;
}): Promise<AgentResult> {
  const history = (opts.history ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-8)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  const doc = opts.document.trim() ? opts.document : "(the document is empty)";
  const models = modelsFor(doc);
  const messages: Msg[] = [
    { role: "system", content: SYSTEM },
    ...history,
    {
      role: "user",
      content: `<document>\n${doc}\n</document>\n\n${opts.prompt}`,
    },
  ];

  let model: string | undefined;
  for (let turn = 0; turn < 3; turn++) {
    const res = await complete(opts.apiKey, models, messages, opts.fetcher ?? fetch);
    model = res.model ?? model;
    // Cut off by the model's output limit: applying it would delete the rest of the document.
    if (res.choice.finish_reason === "length") {
      return { reply: "The model ran out of room before it finished, so I changed nothing. Try a smaller change.", model };
    }
    const msg = res.choice.message;
    messages.push({ role: "assistant", ...msg });

    const call = msg.tool_calls?.find((c) => c.function?.name === "edit_document");
    if (!call) return { reply: msg.content?.trim() || "(no response)", model };

    let args: { markdown?: string; summary?: string } = {};
    try {
      args = JSON.parse(call.function!.arguments);
    } catch {
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: "The arguments were not valid JSON. Call edit_document again with valid JSON.",
      });
      continue;
    }
    if (!args.markdown?.trim()) {
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: "`markdown` was empty. Call edit_document again with the complete document.",
      });
      continue;
    }
    const summary = args.summary?.trim() || "Updated the document";
    return {
      reply: [msg.content?.trim(), summary].filter(Boolean).join("\n\n"),
      model,
      edit: { markdown: args.markdown, summary },
    };
  }
  return { reply: "I couldn't produce a usable edit — try rephrasing the request.", model };
}
