import { mcp } from "@better-auth/mcp";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { jwt, organization } from "better-auth/plugins";

export type AuthEnv = {
  AUTH_DB: D1Database;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  MCP_RESOURCE_URL: string;
};

export const ORGANIZATION_CLAIM =
  "https://stockroom.example/claims/org_id";

function slug(): string {
  return `personal-${crypto.randomUUID()}`;
}

export function authOptions(env: AuthEnv): BetterAuthOptions {
  return {
    appName: "Stockroom",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: env.AUTH_DB,
    emailAndPassword: {
      enabled: true,
    },
    disabledPaths: ["/token"],
    databaseHooks: {
      user: {
        create: {
          after: async (user, endpointContext) => {
            if (!endpointContext) {
              throw new Error(
                "A request context is required to create the user's company.",
              );
            }

            await endpointContext.context.adapter.transaction(async (trx) => {
              const createdAt = new Date();
              const company = await trx.create<
                { id: string; name: string; slug: string; createdAt: Date },
                { id: string }
              >({
                model: "organization",
                data: {
                  name: `${user.name}'s company`,
                  slug: slug(),
                  createdAt,
                },
              });

              await trx.create({
                model: "member",
                data: {
                  organizationId: company.id,
                  userId: user.id,
                  role: "admin",
                  createdAt,
                },
              });
            });
          },
        },
      },
    },
    plugins: [
      jwt({ disableSettingJwtHeader: true }),
      organization({
        allowUserToCreateOrganization: false,
        creatorRole: "admin",
      }),
      mcp({
        loginPage: "/sign-in",
        consentPage: "/consent",
        resource: env.MCP_RESOURCE_URL,
        scopes: ["openid", "profile", "email", "offline_access", "mcp:tools"],
        requireOpenId: false,
        grantTypes: ["authorization_code", "refresh_token"],
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: "infer",
        clientRegistrationDefaultScopes: [
          "openid",
          "profile",
          "email",
          "offline_access",
          "mcp:tools",
        ],
        clientRegistrationRequirePKCE: true,
        postLogin: {
          page: "/select-company",
          shouldRedirect: async ({ session, isContinuation }) => {
            if (!env) {
              throw new Error(
                "Company selection requires the Cloudflare D1 binding.",
              );
            }
            const activeOrganizationId = session.activeOrganizationId;
            const memberships = await env.AUTH_DB.prepare(
              'SELECT "organizationId" FROM "member" WHERE "userId" = ?',
            )
              .bind(session.userId)
              .all<{ organizationId: string }>();
            const activeOrganizationIsCurrent = memberships.results.some(
              (membership) =>
                membership.organizationId === activeOrganizationId,
            );

            return (
              !activeOrganizationIsCurrent ||
              (!isContinuation && memberships.results.length > 1)
            );
          },
          consentReferenceId: ({ session }) => {
            if (typeof session.activeOrganizationId !== "string") {
              throw new Error(
                "Choose a company before authorizing the Stockroom connector.",
              );
            }
            return session.activeOrganizationId;
          },
        },
        customAccessTokenClaims: ({ referenceId }) =>
          referenceId ? { [ORGANIZATION_CLAIM]: referenceId } : {},
      }),
    ],
  };
}

export function createAuth(env: AuthEnv) {
  return betterAuth(authOptions(env));
}
