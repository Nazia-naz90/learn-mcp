import { env, SELF } from "cloudflare:test";
import type { GenericEndpointContext } from "@better-auth/core";
import { getMigrations } from "better-auth/db/migration";
import { signJWT } from "better-auth/plugins";
import { z } from "zod";
import { beforeAll, describe, expect, it } from "vitest";
import { createAuth, ORGANIZATION_CLAIM } from "../src/auth.ts";

const auth = createAuth(env);
const baseUrl = "http://localhost:5173";

beforeAll(async () => {
  const { runMigrations } = await getMigrations(auth.options);
  await runMigrations();
});

type UserFixture = {
  userId: string;
  organizationId: string;
  name: string;
  email: string;
};

const toolResultSchema = z.object({
  isError: z.boolean().optional(),
  structuredContent: z.record(z.string(), z.unknown()).optional(),
  content: z.array(
    z.object({
      type: z.string(),
      text: z.string().optional(),
    }),
  ),
});

async function createTestUser(name: string): Promise<UserFixture> {
  const email = `step05-${crypto.randomUUID()}@example.test`;
  const response = await SELF.fetch(`${baseUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name,
      email,
      password: "Test-only-password-42!",
    }),
  });
  expect(response.status).toBe(200);

  const account = z
    .object({ user: z.object({ id: z.string() }) })
    .passthrough()
    .parse(await response.json());
  const cookie = response.headers.get("set-cookie")?.split(";", 1)[0];
  expect(cookie).toBeTruthy();

  const organizationsResponse = await SELF.fetch(
    `${baseUrl}/api/auth/organization/list`,
    { headers: { cookie: cookie ?? "" } },
  );
  expect(organizationsResponse.status).toBe(200);
  const organizations = z
    .array(z.object({ id: z.string(), name: z.string() }))
    .parse(await organizationsResponse.json());
  const personalOrganization = organizations.find(
    (organization) => organization.name === `${name}'s company`,
  );
  expect(personalOrganization).toBeDefined();

  return {
    userId: account.user.id,
    organizationId: personalOrganization?.id ?? "",
    name,
    email,
  };
}

async function accessTokenFor(
  userId: string,
  organizationId: string,
): Promise<string> {
  const context = await auth.$context;
  const metadataResponse = await SELF.fetch(
    `${baseUrl}/.well-known/oauth-protected-resource/mcp`,
  );
  expect(metadataResponse.status).toBe(200);
  const metadata = z
    .object({
      resource: z.string(),
      authorization_servers: z.array(z.string()).min(1),
    })
    .parse(await metadataResponse.json());
  const endpointContext = {
    method: "POST",
    path: "/test/sign-jwt",
    body: {},
    query: {},
    params: {},
    request: new Request(`${baseUrl}/test/sign-jwt`, { method: "POST" }),
    headers: new Headers(),
    setHeader: () => undefined,
    setStatus: () => undefined,
    getHeader: () => null,
    getCookie: () => null,
    getSignedCookie: async () => null,
    setCookie: () => "",
    setSignedCookie: async () => "",
    responseHeaders: new Headers(),
    json: async <T extends Record<string, unknown> | null>(value: T) => value,
    redirect: () => {
      throw new Error("Unexpected redirect in the test JWT context.");
    },
    error: () => {
      throw new Error("Unexpected API error in the test JWT context.");
    },
    context,
  } satisfies GenericEndpointContext;

  const issuedAt = Math.floor(Date.now() / 1000);
  const clientId = "step04-test-client";
  const token = await signJWT(endpointContext, {
    header: { typ: "at+jwt" },
    payload: {
      sub: userId,
      aud: metadata.resource,
      iss: metadata.authorization_servers[0],
      iat: issuedAt,
      exp: issuedAt + 60,
      jti: crypto.randomUUID(),
      client_id: clientId,
      azp: clientId,
      scope: "mcp:tools",
      [ORGANIZATION_CLAIM]: organizationId,
    },
  });
  const encodedHeader = token.split(".")[0];
  if (!encodedHeader) {
    throw new Error("The test signer returned an invalid JWT.");
  }
  const header = z
    .object({ kid: z.string() })
    .parse(JSON.parse(atob(encodedHeader.replace(/-/g, "+").replace(/_/g, "/"))));
  const jwksResponse = await SELF.fetch(`${baseUrl}/api/auth/jwks`);
  expect(jwksResponse.status).toBe(200);
  const jwks = z
    .object({ keys: z.array(z.object({ kid: z.string() })) })
    .parse(await jwksResponse.json());
  expect(jwks.keys.map(({ kid }) => kid)).toContain(header.kid);

  return token;
}

async function callTool(
  token: string,
  id: number,
  name: string,
  args: Record<string, unknown>,
) {
  const response = await SELF.fetch(`${baseUrl}/mcp`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      host: "localhost:5173",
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
            name: "step05-auth-tests",
            version: "1.0.0",
          },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  const body = await response.text();
  expect(response.status, body).toBe(200);

  const dataLine = body
    .split(/\r?\n/)
    .find((line) => line.startsWith("data:"));
  const payload = JSON.parse(dataLine?.slice(5).trim() ?? body) as unknown;
  const parsed = z
    .object({
      result: toolResultSchema.optional(),
      error: z.object({ code: z.number(), message: z.string() }).optional(),
    })
    .parse(payload);
  expect(parsed.error).toBeUndefined();
  expect(parsed.result).toBeDefined();
  return parsed.result!;
}

async function listTools(token: string): Promise<string[]> {
  const response = await SELF.fetch(`${baseUrl}/mcp`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      host: "localhost:5173",
      "mcp-protocol-version": "2026-07-28",
      "mcp-method": "tools/list",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 20,
      method: "tools/list",
      params: {
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientInfo": {
            name: "step05-auth-tests",
            version: "1.0.0",
          },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  const body = await response.text();
  expect(response.status, body).toBe(200);
  const dataLine = body
    .split(/\r?\n/)
    .find((line) => line.startsWith("data:"));
  const payload = JSON.parse(dataLine?.slice(5).trim() ?? body) as unknown;
  return z
    .object({
      result: z.object({ tools: z.array(z.object({ name: z.string() })) }),
    })
    .parse(payload)
    .result.tools.map(({ name }) => name);
}

describe("Step 05 authentication and sales tools", () => {
  it("accepts OAuth clients that request MCP scopes without openid", async () => {
    const registrationResponse = await SELF.fetch(
      `${baseUrl}/api/auth/oauth2/register`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          client_name: "Claude OAuth test",
          redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
          grant_types: ["authorization_code", "refresh_token"],
          response_types: ["code"],
          token_endpoint_auth_method: "none",
          scope: "mcp:tools offline_access",
        }),
      },
    );
    expect(registrationResponse.status).toBe(201);
    const client = z
      .object({ client_id: z.string() })
      .parse(await registrationResponse.json());

    const authorizationUrl = new URL(
      `${baseUrl}/api/auth/oauth2/authorize`,
    );
    authorizationUrl.search = new URLSearchParams({
      response_type: "code",
      client_id: client.client_id,
      redirect_uri: "https://claude.ai/api/mcp/auth_callback",
      code_challenge: "A".repeat(43),
      code_challenge_method: "S256",
      state: crypto.randomUUID(),
      scope: "mcp:tools offline_access",
      resource: env.MCP_RESOURCE_URL,
      prompt: "consent",
    }).toString();

    const authorizationResponse = await SELF.fetch(authorizationUrl, {
      redirect: "manual",
    });
    expect(authorizationResponse.status).toBe(302);
    const location = authorizationResponse.headers.get("location");
    expect(location).toBeTruthy();
    const destination = new URL(location ?? "", baseUrl);
    expect(destination.origin).toBe(new URL(baseUrl).origin);
    expect(destination.pathname).toBe("/sign-in");
  });

  it(
    "lists only the fixed sales tools and never exposes arbitrary SQL",
    async () => {
      const owner = await createTestUser("Sales Tool Admin");
      const token = await accessTokenFor(owner.userId, owner.organizationId);
      const tools = await listTools(token);

      expect(tools.sort()).toEqual([
        "answer_business_question",
        "compare_designs",
        "describe_schema",
        "list_company_members",
      ]);
    },
    30_000,
  );

  it(
    "returns Forbidden when a company member lists members",
    async () => {
      const admin = await createTestUser("Company Admin");
      const member = await createTestUser("Company Member");

      const context = await auth.$context;
      await context.adapter.create({
        model: "member",
        data: {
          id: crypto.randomUUID(),
          organizationId: admin.organizationId,
          userId: member.userId,
          role: "member",
          createdAt: new Date(),
        },
      });

      const memberToken = await accessTokenFor(
        member.userId,
        admin.organizationId,
      );
      const result = await callTool(
        memberToken,
        4,
        "list_company_members",
        { limit: 50 },
      );

      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Forbidden");
    },
    30_000,
  );

  it(
    "returns member names, emails, and roles to a company admin",
    async () => {
      const admin = await createTestUser("Roster Admin");
      const token = await accessTokenFor(admin.userId, admin.organizationId);

      const result = await callTool(
        token,
        5,
        "list_company_members",
        { limit: 50 },
      );
      const text = result.content
        .map((item) => item.text ?? "")
        .join("\n");

      expect(text).toContain(admin.name);
      expect(text).toContain(admin.email);
      expect(text).toContain("admin");
      expect(result.structuredContent).toMatchObject({
        members: [
          {
            userId: admin.userId,
            name: admin.name,
            email: admin.email,
            role: "admin",
          },
        ],
      });
    },
    30_000,
  );
});
