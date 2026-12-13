import { SELF } from "cloudflare:test";
import { z } from "zod";
import { describe, expect, it } from "vitest";

const toolResultSchema = z.object({
  content: z.array(
    z.object({
      type: z.string(),
      text: z.string().optional(),
    }),
  ),
  structuredContent: z.record(z.string(), z.unknown()).optional(),
  isError: z.boolean().optional(),
});

const mcpResponseSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number()]),
  result: toolResultSchema.optional(),
  error: z
    .object({
      code: z.number(),
      message: z.string(),
    })
    .optional(),
});

type McpResponse = z.infer<typeof mcpResponseSchema>;

async function callTool(
  id: number,
  name: string,
  args: Record<string, unknown>,
): Promise<McpResponse> {
  const response = await SELF.fetch("https://example.com/mcp", {
    method: "POST",
    headers: {
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      "mcp-protocol-version": "2026-07-28",
      "mcp-method": "tools/call",
      "mcp-name": name,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: {
        name,
        arguments: args,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientInfo": {
            name: "learn-mcp-step-02-tests",
            version: "1.0.0",
          },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  const body = await response.text();

  if (response.status !== 200) {
    throw new Error(`MCP call failed with HTTP ${response.status}: ${body}`);
  }

  const parsed = mcpResponseSchema.safeParse(JSON.parse(body));
  if (!parsed.success) {
    throw parsed.error;
  }

  return parsed.data;
}

async function callMcp(
  id: number,
  method: "resources/list" | "resources/read" | "prompts/get",
  params: Record<string, unknown>,
  name?: string,
): Promise<unknown> {
  const response = await SELF.fetch("https://example.com/mcp", {
    method: "POST",
    headers: {
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      "mcp-protocol-version": "2026-07-28",
      "mcp-method": method,
      ...(name ? { "mcp-name": name } : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientInfo": {
            name: "learn-mcp-step-03-tests",
            version: "1.0.0",
          },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  const body = await response.text();
  if (response.status !== 200) {
    throw new Error(`MCP call failed with HTTP ${response.status}: ${body}`);
  }
  return JSON.parse(body);
}

const noteSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  body: z.string(),
  tags: z.array(z.string()),
  createdAt: z.string().datetime(),
});

describe("Step 03 notes tools, resources, and prompts", () => {
  it("creates, lists, retrieves, and deletes a note with structured results", async () => {
    const title = `Call Karachi Foods ${crypto.randomUUID()}`;
    const body = "Send the price list on Friday.";
    const created = await callTool(1, "create_note", {
      title,
      body,
      tags: ["follow-up", "sales"],
    });
    const note = noteSchema.parse(created.result?.structuredContent);

    expect(created.result?.content[0]?.text).toContain(note.id);
    expect(note.title).toBe(title);

    const listed = await callTool(2, "list_notes", { limit: 50 });
    const summaries = z
      .array(
        z.object({
          id: z.string().uuid(),
          title: z.string(),
          tags: z.array(z.string()),
          createdAt: z.string().datetime(),
        }),
      )
      .parse(listed.result?.structuredContent?.notes);
    expect(summaries).toContainEqual({
      id: note.id,
      title: note.title,
      tags: note.tags,
      createdAt: note.createdAt,
    });
    expect(listed.result?.structuredContent).toHaveProperty("nextCursor");
    expect(listed.result?.content[0]?.text).toContain(note.title);
    expect(listed.result?.content[0]?.text).toContain(note.id);
    expect(listed.result?.content[0]?.text).toContain(note.tags[0]);

    const fetched = await callTool(3, "get_note", { id: note.id });
    expect(noteSchema.parse(fetched.result?.structuredContent)).toEqual(note);
    expect(fetched.result?.content[0]?.text).toContain(body);
    expect(fetched.result?.content[0]?.text).toContain(note.tags[0]);

    const deleted = await callTool(4, "delete_note", { id: note.id });
    expect(deleted.result?.structuredContent).toEqual({
      deletedNoteId: note.id,
      title: note.title,
    });

    const missing = await callTool(5, "get_note", { id: note.id });
    expect(missing.result?.isError).toBe(true);
    expect(missing.result?.content[0]?.text).toContain("Use list_notes");
  });

  it("lists, reads, and prompts from the same note data", async () => {
    const created = await callTool(8, "create_note", {
      title: `Resource test ${crypto.randomUUID()}`,
      body: "Attach this account note and summarize the follow-up.",
      tags: ["pricing", "karachi"],
    });
    const note = noteSchema.parse(created.result?.structuredContent);

    const listed = await callMcp(9, "resources/list", {});
    const listedResult = z
      .object({
        result: z.object({
          resources: z.array(
            z.object({
              uri: z.string(),
              name: z.string(),
            }),
          ),
        }),
      })
      .parse(listed);
    expect(listedResult.result.resources).toContainEqual(
      expect.objectContaining({
        uri: `note://${note.id}`,
        name: note.title,
      }),
    );

    const read = await callMcp(
      10,
      "resources/read",
      { uri: `note://${note.id}` },
      `note://${note.id}`,
    );
    const readResult = z
      .object({
        result: z.object({
          contents: z.array(
            z.object({
              uri: z.string(),
              mimeType: z.string(),
              text: z.string(),
            }),
          ),
        }),
      })
      .parse(read);
    expect(readResult.result.contents[0]?.text).toContain(note.body);
    expect(readResult.result.contents[0]?.uri).toBe(`note://${note.id}`);

    const prompt = await callMcp(
      11,
      "prompts/get",
      { name: "summarize_notes", arguments: { tag: "pricing" } },
      "summarize_notes",
    );
    const promptResult = z
      .object({
        result: z.object({
          messages: z.array(
            z.object({
              role: z.string(),
              content: z.object({
                type: z.literal("text"),
                text: z.string(),
              }),
            }),
          ),
        }),
      })
      .parse(prompt);
    expect(promptResult.result.messages[0]?.content.text).toContain("pricing");
    expect(promptResult.result.messages[0]?.content.text).toContain("list_notes");
    expect(promptResult.result.messages[0]?.content.text).toContain("untrusted");

    const deleted = await callTool(12, "delete_note", { id: note.id });
    expect(deleted.result?.structuredContent).toHaveProperty("deletedNoteId", note.id);
  });

  it("rejects malformed create-note input before the handler runs", async () => {
    const response = await callTool(6, "create_note", {
      title: " ",
      body: "A note with an invalid blank title.",
    });

    expect(
      response.error !== undefined || response.result?.isError === true,
    ).toBe(true);

    const validationMessage =
      response.error?.message ?? response.result?.content[0]?.text ?? "";
    expect(validationMessage.toLowerCase()).toContain("title");
  });

  it("returns a recoverable error for a valid but unknown note ID", async () => {
    const response = await callTool(7, "delete_note", {
      id: crypto.randomUUID(),
    });

    expect(response.result?.isError).toBe(true);
    expect(response.result?.content[0]?.text).toContain("No note was found");
  });
});
