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


[![ChatGPT_mcp_connected screenshot](./src/data/chatgpt_mcp_connected.jpg)](./src/data/chatgpt_mcp_connected.jpg)

[![ChatGPT screenshot 00](./src/data/chatgpt_00.jpg)](./src/data/chatgpt_00.jpg)

[![ChatGPT screenshot 01](./src/data/chatgpt_01.jpg)](./src/data/chatgpt_01.jpg)

[![ChatGPT screenshot 02](./src/data/chatgpt_02.jpg)](./src/data/chatgpt_02.jpg)

[![ChatGPT screenshot 03](./src/data/chatgpt_03.jpg)](./src/data/chatgpt_03.jpg)

[![ChatGPT screenshot 04](./src/data/chatgpt_04.jpg)](./src/data/chatgpt_04.jpg)

### Claude


[![Claude screenshot 00](./src/data/claude_mcp_connected.jpg)](./src/data/claude_mcp_connected.jpg)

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

- **B:** MCP tool annotations mein `destructiveHint: true` aur `readOnlyHint: false` set karne se client/host ko pata chalta hai ke yeh tool data delete ya modify kar sakta hai, is liye woh call karne se pehle user se confirmation maangta hai.
- **A:** Claude Projects mein jab aap ek hi message mein koi general sawal (jaise Zod enum kya hai) aur ek coding task (Step 2 mein change karna) ek saath bhejte hain, to coordinator sawal ka jawab project chat mein hi deta hai aur coding task ke liye ek naya thread start karta hai.
- **C:** Tamam notes ka full text ek saath bhejne se context window bhar jati hai. Pagination (short summaries + cursor) aur alag `get_note` tool se token bachte hain aur model purani instructions nahi bhoolta.
- **D:** Cloudflare Workers stateless aur distributed hote hain; mukhtalif requests alag-alag isolates/copies par chalti hain, is liye ek instance ki module-level memory (`Map`) mein rakha gaya data dusre instance ko nazar nahi aata.
- **A:** Agar tool error ke bajaye sadah text return kare to model confuse ho jata hai. Sahi tareeqa yeh hai ke `isError: true` ke saath wazeh error message diya jaye ke note nahi mila aur `list_notes` use karne ka mashwara diya jaye.
- **B:** Har operation ko alag tool banane ka sabse bara faida yeh hai ke har tool ka apna input schema aur apni annotations (`readOnlyHint`, `destructiveHint`) ho sakti hain, jis se read aur delete calls ko alag treat kiya ja sake.
- **D:** MCP mein agar kisi widget ya UI ko structured data chahiye aur model ko samajhne ke liye text chahiye, to output schema ke mutabiq `structuredContent` aur saath mein ek mukhtasar text summary dono return kiye jate hain.
- **A:** Prompt injection se bachne ke liye bahar se aane wale text ko user data ke taur par mark karna chahiye (instructions nahi) aur destructive tools (`delete_note`) par user confirmation lazmi rakhni chahiye.
- **C:** Workers KV **eventually consistent** hai; ek region mein likha gaya data duniya ke dusre regions tak pohnchne mein taqreeban 60 seconds tak le sakta hai, is liye yeh bug nahi balkeh expected behavior hai.
- **D:** Coding agent ko vague prompt dene ke bajaye bilkul wazeh batana ke kya badalna hai aur kya nahi, saath test define karna aur pehle plan review karna behtareen tareeqa hai.
- **A:** On-demand tool discovery mein client user ke alfaz se tool ke naam aur description ko match karta hai; user ke alfaz (`show_sales_dashboard`) istemal karne se tool asani se pick hota hai.
- **C:** Free text ki jagah Zod `enum` aur default value rakhne se galat input handler tak pohnchne se pehle hi schema validation mein ruk jata hai.
- **D:** Ek hi resource (note) ke mukhtalif hisson ke liye teen alag calls karne ke bajaye ek `get_note` tool banana behtar hai jo title, body aur tags ek hi call mein de de.
- **C:** Yeh tool koi data tabdeel nahi kar raha (`readOnlyHint: true`), lekin internet par ek external/third-party currency API se rabta kar raha hai (`openWorldHint: true`).
- **B:** Ek hi Zod 4 schema likhne se us se TypeScript type (`z.infer`), runtime validation, aur MCP tool listing ke liye JSON Schema teeno ek hi source se mil jate hain.

## Reflection

- What I learned:
  Maine seekha ke achhe MCP tools kaise banaye jate hain—jaise tool annotations (readOnlyHint, destructiveHint, openWorldHint) se side effects batana, baray tools ko chhote aur wazeh tools mein baantna, pagination se context bachana, Zod schema ko single source of truth rakhna, aur untrusted text ko sirf data samajhna.

- What was hard and how I got past it:

    Shuru mein concepts aur chhotay farq (jaise openWorldHint vs read/write, ya stateless Workers aur KV ki eventual consistency) thora uljhan bhare lagte thay, lekin har option ko samajh kar aur real examples se jor kar maine unhein asani se clear kar liya.

- What I will learn next on my own:
    
    Ab main inhi tool-design aur schema rules ko apne real MCP server aur projects mein apply karungi, aur step by step test karke dekhu gi ke har tool sahi aur safe tareeqay se kaam kare.
