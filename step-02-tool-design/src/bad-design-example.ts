import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export function registerBadManageTool(server: McpServer): void {
  server.registerTool(
    "manage",
    {
      title: "Manage",
      description: "",
      inputSchema: z.object({
        action: z.string().optional(),
        data: z.unknown().optional(),
      }),
    },
    async () => ({
      isError: true,
      content: [
        {
          type: "text",
          text: "This teaching example is not connected to note storage.",
        },
      ],
    }),
  );
}
