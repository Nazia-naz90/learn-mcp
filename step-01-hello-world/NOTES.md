Live `/mcp` URL: https://learn-mcp-step-01.hackathon-mcp-helo-world.workers.dev/mcp

# Step 01: Hello World
- **Local `/mcp` URL:** `http://localhost:8787/mcp` while `cf dev` is running.
- **Tools:** `greet` returns a greeting; `get_time` returns the current time in UTC or an IANA time zone.
- **Verification:** `npm run check` passes (typecheck and 3 tests); `npm run build` passes. A live POST to `/mcp` returned `Hello, Nazia! Welcome to Stockroom.` with matching structured content. A GET returns HTTP 405, which is expected for an MCP endpoint that accepts POST requests.
- **Client checks:** `greet` and `get_time` were tested successfully in Claude and ChatGPT. Screenshots are attached.

## Screenshots Chatgpt & Claude:
[![ChatGPT calling greet](./src/data/chatgpt-00.jpg)](./src/data/chatgpt-00.jpg)

[![ChatGPT calling get_time](./src/data/chatgpt-01.jpg)](./src/data/chatgpt-01.jpg)

[![Claude calling greet](./src/data/claude-00.jpg)](./src/data/claude-00.jpg)

[![Claude calling get_time](./src/data/claude-01.jpg)](./src/data/claude-01.jpg)

## Practice questions

Complete the questions before opening the answers in the step README, then record your answers here.

Practice:

## Reflection

- What I learned:

An MCP server is a small program that offers tools (like greet and get_time) to AI apps. Claude or ChatGPT is the host, and my Worker is the server. I learned that a remote server works over one HTTPS /mcp URL, so I add it once and it works everywhere. I also learned that the server must be stateless: it builds a fresh McpServer for every request and keeps nothing in memory between calls, so one user's data never mixes with another's.

- What was hard and how I got past it:

Understanding why nothing should live at module level, and how to tell whether a problem is in my server or in the connector setup. I got past it by testing the server alone with the MCP Inspector first, then writing a test that sends 20 requests at the same time and checking that each reply has its own name.

- What I will learn next on my own:

How to add sign-in (auth) to the server, how to keep data in a real store like KV or a database, and how to write tool descriptions so the model picks the right tool.
