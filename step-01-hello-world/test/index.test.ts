import { SELF } from "cloudflare:test";
import { z } from "zod";
import { describe, expect, it } from "vitest";

const mcpResponseSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number()]),
  result: z
    .object({
      resultType: z.string(),
      content: z
        .array(
          z.object({
            type: z.string(),
            text: z.string().optional(),
          }),
        )
        .optional(),
      structuredContent: z.record(z.string(), z.unknown()).optional(),
      isError: z.boolean().optional(),
    })
    .optional(),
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
  args: Record<string, string>,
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
            name: "learn-mcp-step-01-tests",
            version: "1.0.0",
          },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });

  const responseBody = await response.text();
  if (response.status !== 200) {
    throw new Error(`MCP call failed with HTTP ${response.status}: ${responseBody}`);
  }

  const parsed = mcpResponseSchema.safeParse(JSON.parse(responseBody));

  if (!parsed.success) {
    throw parsed.error;
  }

  return parsed.data;
}

describe("Step 01 MCP tools", () => {
  it("keeps concurrent greet calls isolated", async () => {
    const names = Array.from({ length: 20 }, (_, index) => `Learner ${index}`);
    const responses = await Promise.all(
      names.map((name, index) => callTool(index + 1, "greet", { name })),
    );

    for (const [index, response] of responses.entries()) {
      const name = names[index];
      expect(name).toBeDefined();
      expect(response.error).toBeUndefined();
      expect(response.result?.isError).not.toBe(true);
      expect(response.result?.structuredContent).toEqual({
        greeting: `Hello, ${name}! Welcome to Stockroom.`,
      });
      expect(response.result?.content?.[0]?.text).toContain(name);
    }
  });

  it("returns current time in UTC by default and supports an IANA zone", async () => {
    const utcResponse = await callTool(21, "get_time", {});
    const zoneResponse = await callTool(22, "get_time", {
      timezone: "Asia/Karachi",
    });

    expect(utcResponse.result?.structuredContent).toMatchObject({
      timezone: "UTC",
    });
    expect(zoneResponse.result?.structuredContent).toMatchObject({
      timezone: "Asia/Karachi",
    });
    expect(zoneResponse.result?.content?.[0]?.text).toContain("Asia/Karachi");
  });

  it("returns a clear tool error for an invalid IANA zone", async () => {
    const response = await callTool(23, "get_time", {
      timezone: "Not/A_Timezone",
    });

    expect(response.result?.isError).toBe(true);
    expect(response.result?.content?.[0]?.text).toContain(
      "is not a valid IANA time zone",
    );
  });
});
