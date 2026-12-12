import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

const greetInput = z.object({
  name: z.string().trim().min(1).max(80).describe("The person's name."),
});

const greetOutput = z.object({
  greeting: z.string(),
});

const getTimeInput = z.object({
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .describe("An IANA time zone, such as America/New_York. Defaults to UTC."),
});

const getTimeOutput = z.object({
  timezone: z.string(),
  isoTime: z.string(),
  displayTime: z.string(),
});

function isValidTimeZone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch (error) {
    if (error instanceof RangeError) {
      return false;
    }

    throw error;
  }
}

function createServer(): McpServer {
  const server = new McpServer({
    name: "learn-mcp-step-01",
    version: "1.0.0",
  });

  server.registerTool(
    "greet",
    {
      title: "Greet someone",
      description: "Return a friendly greeting for the person named in the request.",
      inputSchema: greetInput,
      outputSchema: greetOutput,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ name }) => {
      const greeting = `Hello, ${name}! Welcome to Stockroom.`;

      return {
        content: [{ type: "text", text: greeting }],
        structuredContent: { greeting },
      };
    },
  );

  server.registerTool(
    "get_time",
    {
      title: "Get the current time",
      description:
        "Return the current time in UTC or in the requested IANA time zone.",
      inputSchema: getTimeInput,
      outputSchema: getTimeOutput,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ timezone }) => {
      const selectedTimeZone = timezone ?? "UTC";

      if (!isValidTimeZone(selectedTimeZone)) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `"${selectedTimeZone}" is not a valid IANA time zone.`,
            },
          ],
        };
      }

      const now = new Date();
      const displayTime = new Intl.DateTimeFormat("en-US", {
        dateStyle: "full",
        timeStyle: "long",
        timeZone: selectedTimeZone,
      }).format(now);
      const time = {
        timezone: selectedTimeZone,
        isoTime: now.toISOString(),
        displayTime,
      };

      return {
        content: [
          {
            type: "text",
            text: `Current time in ${time.timezone}: ${time.displayTime} (${time.isoTime}).`,
          },
        ],
        structuredContent: time,
      };
    },
  );

  return server;
}

const handler = createMcpHandler(createServer);

export default {
  fetch: handler,
} satisfies ExportedHandler;
