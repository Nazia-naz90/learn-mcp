Live `/mcp` URL: https://learn-mcp-step-02.hackathon-mcp-helo-world.workers.dev/mcp

# Step 02: Designing Good Tools
- **Local `/mcp` URL:** `http://localhost:8787/mcp` while `cf dev` is running.
- **Tools:** `list_notes`, `get_note`, `create_note`, and `delete_note`; notes use the `NOTES` Workers KV binding.
- **Verification:** `npm run check` passes (typecheck and 3 tests); `npm run build` passes. Live POST checks passed for create, list, get, and delete; the temporary test note was deleted.
- **Client checks:** Claude Desktop `create_note` and `get_note` verified against the live KV record. Screenshots are linked below; confirm ChatGPT's actual MCP tool-call activity before treating that client check as complete. This step has no authentication; use synthetic test notes only.

## Deployment screenshot

The Cloudflare dashboard shows the deployed Step 02 Worker and its `NOTES` KV binding. This is deployment evidence, not proof of an MCP tool call.

[![Cloudflare Step 02 deployment and NOTES KV binding](./src/data/claudeflare.jpg)](./src/data/claudeflare.jpg)

## Screenshots

### ChatGPT

[![ChatGPT screenshot 00](./src/data/chatgpt_00.jpg)](./src/data/chatgpt_00.jpg)

[![ChatGPT screenshot 01](./src/data/chatgpt_01.jpg)](./src/data/chatgpt_01.jpg)

[![ChatGPT screenshot 02](./src/data/chatgpt_02.jpg)](./src/data/chatgpt_02.jpg)

[![ChatGPT screenshot 03](./src/data/chatgpt_03.jpg)](./src/data/chatgpt_03.jpg)

[![ChatGPT screenshot 04](./src/data/chatgpt_04.jpg)](./src/data/chatgpt_04.jpg)

### Claude

[![Claude screenshot 00](./src/data/claude_00.jpg)](./src/data/claude_00.jpg)

[![Claude screenshot 01](./src/data/claude_01.jpg)](./src/data/claude_01.jpg)

[![Claude screenshot 02](./src/data/claude_02.jpg)](./src/data/claude_02.jpg)

[![Claude screenshot 03](./src/data/claude_03.jpg)](./src/data/claude_03.jpg)

### Claude MCP tool calls

[![Claude list_notes tool call](./src/data/MCP_tools_calling.jpg)](./src/data/MCP_tools_calling.jpg)

[![Claude list_notes results](./src/data/MCP_toolsCalling_01.jpg)](./src/data/MCP_toolsCalling_01.jpg)

[![Claude get_note tool results](./src/data/MCP_toolsCalling_02.jpg)](./src/data/MCP_toolsCalling_02.jpg)

[![Claude note details](./src/data/MCP_toolsCalling_03.jpg)](./src/data/MCP_toolsCalling_03.jpg)

## Practice questions

Complete all fifteen questions in the step README before opening the answers.

Practice:

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
