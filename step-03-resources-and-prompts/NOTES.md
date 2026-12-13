# Step 03: Resources and Prompts

Live `/mcp` URL: https://learn-mcp-step-03.hackathon-mcp-helo-world.workers.dev/mcp

## Verification

- `npm run check` passes: strict TypeScript typecheck and 4 Vitest/Workers runtime tests.
- `npm run build` passes.
- `npm run deploy` deployed the `learn-mcp-step-03` Worker.
- Live smoke tests passed for:
  - `create_note`
  - `resources/list`
  - `resources/read`
  - `prompts/get`
  - `delete_note`
- The live smoke-test note was deleted after verification.
- KV namespace: `learn-mcp-step-03-notes`

## MCP primitive decisions

- **Tools:** `list_notes`, `get_note`, `create_note`, and `delete_note` stay tools because the model chooses them and the two write tools have side effects.
- **Resource:** Each note is a `note://{id}` resource because the host or user chooses which note context to attach.
- **Prompt:** `summarize_notes` is a user-chosen message template. It accepts an optional `tag` argument and instructs the model to use the note tools and resources while treating note text as untrusted data.
- Static note search or filtering remains a tool rather than a resource because the model provides search/filter parameters at call time.
- Reading or listing notes is read-only and does not change note state.

## Prompts and skills

MCP prompts are user-controlled templates: the client shows them as menu or slash-command entries, and `prompts/get` returns messages for the user and model. They are less used today because application-specific instructions are harder to discover and reuse consistently across clients. An MCP skill is model-loaded reusable know-how, usually served through `skill://` resources and read only when the model decides the skill is relevant. The client can approve or load it, while a prompt is explicitly selected by the user and immediately expands into chat messages.

## Resource notifications

Creating or deleting a note calls `handler.notify.resourcesChanged()`. This publishes `notifications/resources/list_changed` to open `subscriptions/listen` streams connected to the same handler and change-event bus. It does not guarantee delivery to clients that are offline or on another handler/bus instance. The resource list can still be refreshed by `resources/list`, so this notification is an optimization.

## Practice questions

The fifteen scenario questions in the step README are an individual manual exercise. Record answers in the form `Practice: 1 B, 2 D, 3 A, …` only after answering them without AI or open code.

## Manual client checks remaining

- Attach a `note://{id}` resource in Claude and ChatGPT if the client exposes it.
- Run `summarize_notes` where supported; otherwise verify it with the MCP Inspector.
- Save real client screenshots as `claude.png` and `chatgpt.png` in this step folder.
- Create a short project-defence video only for milestone steps, not required at step 03.

## Screenshots of chatgpt & Chatgpt

[![MCP_inspector_03 screenshot](./src/data/MCP_inspector_03.jpg)](./src/data/MCP_inspector_03.jpg)

[![MCP_inspector_03_partTow screenshot](./src/data/MCP_inspector_03_partTow.jpg)](./src/data/MCP_inspector_03_partTow.jpg)

[![HackStep_03_Claude screenshot](./src/data/HackStep_03_Claude.jpg)](./src/data/HackStep_03_Claude.jpg)

[![step_03_claude_chat screenshot](./src/data/step_03_claude_chat.jpg)](./src/data/step_03_claude_chat.jpg)


[![step_03_claude_chat_partTow screenshot](./src/data/step_03_claude_chat_partTow.jpg)](./src/data/step_03_claude_chat_partTow.jpg)


[![step_03_chatgpt_chat screenshot](./src/data/step_03_chatgpt_chat.jpg)](./src/data/step_03_chatgpt_chat.jpg)


