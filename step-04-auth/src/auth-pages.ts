import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import type { createAuth } from "./auth.ts";

type AuthApi = ReturnType<typeof createAuth>;

function htmlResponse(html: string): Response {
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy": "frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "no-referrer",
    },
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function signedOAuthQuery(url: URL): string {
  const params = new URLSearchParams(url.search);
  const signedParams = new Set([
    "sig",
    "ba_param",
    ...params.getAll("ba_param"),
  ]);
  return [...params]
    .filter(([name]) => signedParams.has(name))
    .map(
      ([name, value]) =>
        `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    )
    .join("&");
}

function accountPage(): Response {
  return htmlResponse(`<!doctype html>
<html lang="en">
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sign in to Stockroom</title>
  <main>
    <h1>Sign in to Stockroom</h1>
    <p>Use your Stockroom account to connect this MCP server.</p>
    <form id="account-form">
      <label>Email <input name="email" type="email" autocomplete="email" required></label>
      <label>Password <input name="password" type="password" autocomplete="current-password" minlength="8" required></label>
      <label id="name-row" hidden>Name <input name="name" autocomplete="name"></label>
      <button id="submit" type="submit">Sign in</button>
    </form>
    <button id="mode" type="button">Create an account instead</button>
    <p id="message" role="status"></p>
  </main>
  <script>
    const form = document.querySelector("#account-form");
    const modeButton = document.querySelector("#mode");
    const nameRow = document.querySelector("#name-row");
    const message = document.querySelector("#message");
    let creatingAccount = false;
    modeButton.addEventListener("click", () => {
      creatingAccount = !creatingAccount;
      nameRow.hidden = !creatingAccount;
      form.elements.password.autocomplete = creatingAccount ? "new-password" : "current-password";
      document.querySelector("#submit").textContent = creatingAccount ? "Create account" : "Sign in";
      modeButton.textContent = creatingAccount ? "I already have an account" : "Create an account instead";
      message.textContent = "";
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.textContent = "Working…";
      const values = Object.fromEntries(new FormData(form));
      const params = new URLSearchParams(location.search);
      const signedNames = new Set(["sig", "ba_param", ...params.getAll("ba_param")]);
      const oauth_query = [...params.entries()]
        .filter(([name]) => signedNames.has(name))
        .map(([name, value]) => encodeURIComponent(name) + "=" + encodeURIComponent(value))
        .join("&");
      const endpoint = creatingAccount ? "sign-up/email" : "sign-in/email";
      const body = creatingAccount
        ? { name: values.name, email: values.email, password: values.password, oauth_query }
        : { email: values.email, password: values.password, oauth_query };
      try {
        const response = await fetch("/api/auth/" + endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Sign-in failed.");
        if (result.url) {
          location.assign(result.url);
        } else if (oauth_query) {
          const next = await fetch("/api/auth/oauth2/continue", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              ...(creatingAccount ? { created: true } : {}),
              oauth_query,
            }),
          });
          const continuation = await next.json();
          if (!next.ok || !continuation.url) {
            throw new Error(continuation.message || "Could not continue sign-in.");
          }
          location.assign(continuation.url);
        } else {
          message.textContent = "Signed in. You can close this page.";
        }
      } catch (error) {
        message.textContent = error instanceof Error ? error.message : "Sign-in failed.";
      }
    });
  </script>
</html>`);
}

function companySelectionPage(): Response {
  return htmlResponse(`<!doctype html>
<html lang="en">
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Choose your Stockroom company</title>
  <main>
    <h1>Choose your company</h1>
    <p>The connection will be authorized for the company you choose.</p>
    <form id="company-form">
      <label>Company <select name="organizationId" required></select></label>
      <button type="submit">Continue</button>
    </form>
    <p id="message" role="status"></p>
  </main>
  <script>
    const form = document.querySelector("#company-form");
    const select = form.elements.organizationId;
    const message = document.querySelector("#message");
    const params = new URLSearchParams(location.search);
    const signedNames = new Set(["sig", "ba_param", ...params.getAll("ba_param")]);
    const oauth_query = [...params.entries()]
      .filter(([name]) => signedNames.has(name))
      .map(([name, value]) => encodeURIComponent(name) + "=" + encodeURIComponent(value))
      .join("&");
    async function post(path, body) {
      const response = await fetch("/api/auth/" + path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not continue.");
      return data;
    }
    fetch("/api/auth/organization/list")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Could not load companies.");
        for (const organization of result) {
          const option = document.createElement("option");
          option.value = organization.id;
          option.textContent = organization.name;
          select.append(option);
        }
        if (select.options.length === 0) throw new Error("No company is linked to this account.");
      })
      .catch((error) => { message.textContent = error.message; });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.textContent = "Saving your choice…";
      try {
        await post("organization/set-active", { organizationId: select.value });
        const result = await post("oauth2/continue", { postLogin: true, oauth_query });
        if (!result.url) throw new Error("The authorization server did not return a continuation URL.");
        location.assign(result.url);
      } catch (error) {
        message.textContent = error instanceof Error ? error.message : "Could not continue.";
      }
    });
  </script>
</html>`);
}

async function consentPage(request: Request, auth: AuthApi): Promise<Response> {
  const url = new URL(request.url);
  const oauthQuery = signedOAuthQuery(url);
  if (!oauthQuery) {
    return new Response("Missing signed authorization request.", { status: 400 });
  }

  const { secret } = await auth.$context;
  if (!(await verifyOAuthQueryParams(oauthQuery, secret))) {
    return new Response("Invalid or expired authorization request.", {
      status: 400,
    });
  }

  const query = new URLSearchParams(oauthQuery);
  const clientId = query.get("client_id");
  const redirectUri = query.get("redirect_uri");
  if (!clientId || !redirectUri) {
    return new Response("Authorization request is missing client details.", {
      status: 400,
    });
  }

  const context = await auth.$context;
  const client = await context.adapter.findOne({
    model: "oauthClient",
    where: [{ field: "clientId", value: clientId }],
  });
  if (!client) {
    return new Response("The requesting OAuth client was not found.", {
      status: 400,
    });
  }
  const clientHost = clientId.startsWith("https://")
    ? new URL(clientId).host
    : clientId;
  const redirect = new URL(redirectUri);
  const redirectDestination = redirect.host || redirect.href;
  const scopes = (query.get("scope") ?? "").split(/\s+/).filter(Boolean);
  const storedClientName = Object.getOwnPropertyDescriptor(client, "name")?.value;
  const clientName =
    typeof storedClientName === "string" ? storedClientName : clientId;

  return htmlResponse(`<!doctype html>
<html lang="en">
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Authorize Stockroom</title>
  <main>
    <h1>Authorize Stockroom</h1>
    <p><strong>${escapeHtml(clientName)}</strong> (${escapeHtml(clientHost)}) is requesting access.</p>
    <p>After approval, the authorization response will go to: <code>${escapeHtml(redirectDestination)}</code></p>
    <h2>Requested access</h2>
    <ul>${scopes.map((scope) => `<li>${escapeHtml(scope)}</li>`).join("")}</ul>
    <button id="approve" type="button">Approve</button>
    <button id="deny" type="button">Deny</button>
    <p id="message" role="status"></p>
  </main>
  <script>
    const message = document.querySelector("#message");
    const oauth_query = ${JSON.stringify(oauthQuery).replaceAll("<", "\\u003c")};
    async function consent(accept) {
      message.textContent = "Working…";
      try {
        const response = await fetch("/api/auth/oauth2/consent", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ accept, oauth_query }),
        });
        const result = await response.json();
        if (!response.ok || !result.url) throw new Error(result.message || "Could not record consent.");
        location.assign(result.url);
      } catch (error) {
        message.textContent = error instanceof Error ? error.message : "Could not record consent.";
      }
    }
    document.querySelector("#approve").addEventListener("click", () => consent(true));
    document.querySelector("#deny").addEventListener("click", () => consent(false));
  </script>
</html>`);
}

export async function handleAuthPage(
  request: Request,
  auth: AuthApi,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (request.method !== "GET") return null;

  if (url.pathname === "/sign-in") return accountPage();
  if (url.pathname === "/select-company") return companySelectionPage();
  if (url.pathname === "/consent") return consentPage(request, auth);
  return null;
}
