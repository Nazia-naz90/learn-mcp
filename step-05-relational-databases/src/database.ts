import type { Client } from "pg";

type PostgreSqlError = Error & { code?: string };

export class DatabaseUnavailableError extends Error {
  constructor() {
    super(
      "The sales database is unavailable. Check the DATABASE_URL secret and Neon status.",
    );
    this.name = "DatabaseUnavailableError";
  }
}

export async function withDatabase<T>(
  connectionString: string,
  operation: (client: Client) => Promise<T>,
): Promise<T> {
  if (!connectionString.trim()) {
    throw new DatabaseUnavailableError();
  }

  const { Client } = await import("pg");
  const client = new Client({ connectionString });
  client.on("error", (error: PostgreSqlError) => {
    console.error("PostgreSQL client error.", {
      code: error.code ?? "unknown",
    });
  });

  let connected = false;
  try {
    await client.connect();
    connected = true;
    return await operation(client);
  } catch (error) {
    if (!connected) {
      const code =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof error.code === "string"
          ? error.code
          : "unknown";
      console.error("Could not connect to the sales database.", { code });
      throw new DatabaseUnavailableError();
    }

    throw error;
  } finally {
    if (connected) {
      await client.end();
    }
  }
}
