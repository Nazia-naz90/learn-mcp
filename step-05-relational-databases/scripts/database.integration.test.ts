import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Client } from "pg";
import {
  answerBusinessQuestion,
  compareDesigns,
  describeSchemaOutputSchema,
  describeSchema,
} from "../src/business.ts";
import { applyMigrations } from "./migrate.ts";

type PostgreSqlError = Error & { code?: string };

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "TEST_DATABASE_URL is missing. Set it to a disposable local PostgreSQL database or Neon test branch; do not use the dev or production database.",
  );
}
const testDatabase = new URL(connectionString);
const appDatabase = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL)
  : null;
if (
  appDatabase &&
  testDatabase.hostname === appDatabase.hostname &&
  testDatabase.pathname === appDatabase.pathname
) {
  throw new Error(
    "TEST_DATABASE_URL must be separate from DATABASE_URL so integration tests cannot write to the app database.",
  );
}

const client = new Client({ connectionString });
let connected = false;
let transactionStarted = false;
client.on("error", (error: PostgreSqlError) => {
  console.error("Integration-test database client error.", {
    code: error.code ?? "unknown",
  });
});

const organizationA = `test-a-${crypto.randomUUID()}`;
const organizationB = `test-b-${crypto.randomUUID()}`;
const categoryId = "test-category";
const productA = "test-product-a";
const productB = "test-product-b";
const orderA = "test-order-a";
const orderB = "test-order-b";

before(async () => {
  await client.connect();
  connected = true;
  await applyMigrations(client);
  await client.query("BEGIN");
  transactionStarted = true;
  await client.query(
    `
      INSERT INTO categories (org_id, category_id, name)
      VALUES ($1, $2, 'Test category'), ($3, $2, 'Test category')
    `,
    [organizationA, categoryId, organizationB],
  );
  await client.query(
    `
      INSERT INTO customers (org_id, customer_id, name, email, city)
      VALUES
        ($1, 'customer-a', 'Test Customer A', 'a@example.test', 'Lahore'),
        ($2, 'customer-a', 'Test Customer B', 'b@example.test', 'Karachi')
    `,
    [organizationA, organizationB],
  );
  await client.query(
    `
      INSERT INTO products (org_id, product_id, category_id, name, current_price)
      VALUES
        ($1, $2, $3, 'Product A', 10),
        ($4, $5, $3, 'Product B', 99)
    `,
    [organizationA, productA, categoryId, organizationB, productB],
  );
  await client.query(
    `
      INSERT INTO orders (org_id, order_id, customer_id, order_date)
      VALUES
        ($1, $2, 'customer-a', '2026-11-10'),
        ($3, $4, 'customer-a', '2026-11-11')
    `,
    [organizationA, orderA, organizationB, orderB],
  );
  await client.query(
    `
      INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
      VALUES
        ($1, $2, $3, 2, 10),
        ($4, $5, $6, 5, 99)
    `,
    [organizationA, orderA, productA, organizationB, orderB, productB],
  );
  await client.query(
    `
      INSERT INTO staging.sales_1nf (
        org_id, order_id, order_date, customer_id, customer_name,
        customer_email, customer_city, product_id, product_name,
        category_name, quantity, unit_price
      )
      VALUES
        ($1, 'test-order-old-city', '2026-10-10', 'customer-a', 'Test Customer A',
          'a@example.test', 'Karachi', $2, 'Product A', 'Test category', 1, 10),
        ($1, 'test-order-current-city', '2026-11-10', 'customer-a', 'Test Customer A',
          'a@example.test', 'Lahore', $2, 'Product A', 'Test category', 2, 10),
        ($3, $4, '2026-11-11', 'customer-a', 'Test Customer B',
          'b@example.test', 'Karachi', $5, 'Product B', 'Test category', 5, 99)
    `,
    [organizationA, productA, organizationB, orderB, productB],
  );
});

after(async () => {
  if (transactionStarted) await client.query("ROLLBACK");
  if (connected) await client.end();
});

test("describes the five normalized tables and their composite tenant keys", async () => {
  const schema = describeSchemaOutputSchema.parse(
    await describeSchema(client),
  );
  assert.deepEqual(
    schema.tables.map(({ name }) => name).sort(),
    ["categories", "customers", "order_items", "orders", "products"],
  );
  for (const table of schema.tables) {
    const primaryKey = table.keys.find((key) => key.type === "PRIMARY KEY");
    assert.ok(primaryKey, `${table.name} should declare a primary key`);
    assert.ok(
      primaryKey.columns.includes("org_id"),
      `${table.name} primary key must include org_id`,
    );
  }
});

test("business answers return only rows owned by the authenticated company", async () => {
  const result = await answerBusinessQuestion(
    client,
    organizationA,
    "top_products",
    undefined,
    10,
  );
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0]?.name, "Product A");
  assert.equal(result.rows[0]?.revenue, "20.00");
});

test("city comparison shows repeated spreadsheet facts and the current normalized city", async () => {
  const result = await compareDesigns(
    client,
    organizationA,
    "customer_city_conflicts",
    undefined,
  );
  assert.equal(result.rows.length, 1);
  assert.deepEqual(result.rows[0]?.historical_cities, ["Karachi", "Lahore"]);
  assert.equal(result.rows[0]?.normalized_city, "Lahore");
});

test("composite foreign keys reject a product owned by another company", async () => {
  await client.query("SAVEPOINT cross_tenant_reference");
  await assert.rejects(
    client.query(
      `
        INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
        VALUES ($1, $2, $3, 1, 10)
      `,
      [organizationA, orderA, productB],
    ),
  );
  await client.query("ROLLBACK TO SAVEPOINT cross_tenant_reference");
  await client.query("RELEASE SAVEPOINT cross_tenant_reference");
});
