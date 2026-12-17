import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "pg";
import { DEMO_ORG_ID } from "../src/constants.ts";

type PostgreSqlError = Error & { code?: string };

function targetOrganizationId(): string {
  const value = process.argv[2] ?? process.env.SEED_ORG_ID;
  if (!value || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) {
    throw new Error(
      "Pass the signed-in company's organization ID: npm run db:seed -- <org-id>.",
    );
  }
  if (value === DEMO_ORG_ID) {
    throw new Error("The demo company cannot be used as the seed destination.");
  }
  return value;
}

async function seedOrganization(
  client: Client,
  organizationId: string,
): Promise<number> {
  const tables = [
    ["categories", "category_id, name"],
    ["customers", "customer_id, name, email, city"],
    ["products", "product_id, category_id, name, current_price"],
    ["orders", "order_id, customer_id, order_date"],
    ["order_items", "order_id, product_id, quantity, unit_price"],
    [
      "staging.flat_sales",
      "source_row_id, order_id, order_date, customer_id, customer_name, customer_email, customer_city, product_ids, product_names, categories, quantities, unit_prices",
    ],
    [
      "staging.sales_1nf",
      "order_id, order_date, customer_id, customer_name, customer_email, customer_city, product_id, product_name, category_name, quantity, unit_price",
    ],
    [
      "staging.orders_2nf",
      "order_id, order_date, customer_id, customer_name, customer_email, customer_city",
    ],
    [
      "staging.products_2nf",
      "product_id, product_name, category_name, current_price",
    ],
    ["staging.order_items_2nf", "order_id, product_id, quantity, unit_price"],
  ] as const;

  let inserted = 0;
  for (const [table, columns] of tables) {
    const result = await client.query(
      `INSERT INTO ${table} (org_id, ${columns})
       SELECT $2, ${columns}
       FROM ${table}
       WHERE org_id = $1
       ON CONFLICT DO NOTHING`,
      [DEMO_ORG_ID, organizationId],
    );
    inserted += result.rowCount ?? 0;
  }
  return inserted;
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is missing. Set it in the git-ignored .dev.vars file to the Neon dev branch.",
    );
  }

  const organizationId = targetOrganizationId();
  const client = new Client({ connectionString });
  client.on("error", (error: PostgreSqlError) => {
    console.error("Seed database client error.", {
      code: error.code ?? "unknown",
    });
  });

  let connected = false;
  try {
    await client.connect();
    connected = true;
    await client.query("BEGIN");
    try {
      const inserted = await seedOrganization(client, organizationId);
      await client.query("COMMIT");
      console.log(
        `Copied demo sales into organization ${organizationId}; inserted ${inserted} rows (existing rows were left unchanged).`,
      );
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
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
    console.error(error instanceof Error ? error.message : "Seeding failed.");
    process.exitCode = 1;
  });
}
