import { readdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Client } from "pg";

type PostgreSqlError = Error & { code?: string };

export async function applyMigrations(client: Client): Promise<string[]> {
  const migrationPath = resolve(
    dirname(fileURLToPath(import.meta.url)),
    "../db/migrations",
  );
  const files = (await readdir(migrationPath))
    .filter((name) => /^\d{3}_[a-z0-9_-]+\.sql$/.test(name))
    .sort();

  await client.query(`
    CREATE TABLE IF NOT EXISTS public.schema_migrations (
      migration_name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const applied: string[] = [];
  for (const file of files) {
    const existing = await client.query(
      "SELECT 1 FROM public.schema_migrations WHERE migration_name = $1",
      [file],
    );
    if (existing.rowCount) continue;

    const sql = await readFile(
      resolve(migrationPath, file),
      { encoding: "utf8" },
    );
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query(
        "INSERT INTO public.schema_migrations (migration_name) VALUES ($1)",
        [file],
      );
      await client.query("COMMIT");
      applied.push(file);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }

  return applied;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const envFileIndex = args.indexOf("--env-file");
  if (envFileIndex !== -1) {
    const envFile = args[envFileIndex + 1];
    if (!envFile || args.indexOf("--env-file", envFileIndex + 1) !== -1) {
      throw new Error("Provide exactly one path after --env-file.");
    }

    delete process.env.DATABASE_URL;
    process.loadEnvFile(resolve(envFile));
  } else {
    delete process.env.DATABASE_URL;
    process.loadEnvFile(resolve(".dev.vars"));
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is missing from the selected environment file.",
    );
  }

  const client = new Client({ connectionString });
  client.on("error", (error: PostgreSqlError) => {
    console.error("Migration database client error.", {
      code: error.code ?? "unknown",
    });
  });

  let connected = false;
  try {
    await client.connect();
    connected = true;
    const applied = await applyMigrations(client);
    console.log(
      applied.length > 0
        ? `Applied migrations: ${applied.join(", ")}`
        : "Database is already up to date.",
    );
  } finally {
    if (connected) await client.end();
  }
}

const invokedPath = process.argv[1];
if (
  invokedPath &&
  import.meta.url === pathToFileURL(resolve(invokedPath)).href
) {
  main().catch((error: unknown) => {
    const name = error instanceof Error ? error.name : "UnknownError";
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "string"
        ? ` (${error.code})`
        : "";
    console.error(`Migration failed: ${name}${code}.`);
    process.exitCode = 1;
  });
}
