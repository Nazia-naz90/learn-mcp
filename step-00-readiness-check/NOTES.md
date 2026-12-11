# NOTES.md — Step 00 Readiness Check

## Tools
- node v24.24.0
- npm 11.21.3
- git 2.44.0.windows.1
- cf 1.1.0 (`npx cf --version`)

## Terminal
- `set STOCKROOM_ENV=dev` sirf usi terminal window mein rehta hai. Naya window us ko nahi dekhta.
- Is liye local secrets `.dev.vars` mein rakhte hain, aur production ke liye `cf workers secrets update`.

## TypeScript
- Zod validation fail ho to `checkStock` ek error object return karta hai aur `fetch` call hi nahi hota.
- `fetch` Promise deta hai, is liye `await` zaroori hai.
- 404 par `res.ok` false hota hai aur message "Stock service answered 404" aata hai.

## HTTP aur JSON
- `panaversity/learn-mcp` ka status 200 tha, content-type `application/json; charset=utf-8`, default branch `main`.
- Repo na ho to 404.

## SQL
- Result: 1 row, Karachi Foods | 500.
- `WHERE` rows ko `GROUP BY` se pehle filter karta hai, is liye Lahore Traders nahi aaya.
- `customers.id` primary key hai, `orders.customer_id` foreign key.

## Secrets
- `.gitignore` mein `.dev.vars`, `.dev.vars.*` aur `!.dev.vars.example`.
- Key public ho jaye to sabse pehle rotate karna.

## Mera apna nuqta
- Step 00 se mujhe samajh aaya ke tools ke versions check karna, code ko run karne se pehle samajhna, SQL ka result predict karna aur secrets ko safe rakhna kitna zaroori hai.
- Kuch concepts ko ek saath samajhna thora challenging tha, lekin examples ko step by step dekh kar aur output ka reason samajh kar clarity mili.
- Ab main Step 01 mein remote MCP server banana seekhna chahti hoon aur har change ko review karke samajhne ki practice jari rakhungi.
