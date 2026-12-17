import type { Client, QueryResultRow } from "pg";
import { z } from "zod";

export const describeSchemaOutputSchema = z.object({
  tables: z.array(
    z.object({
      name: z.string(),
      columns: z.array(
        z.object({
          name: z.string(),
          dataType: z.string(),
          nullable: z.boolean(),
          defaultValue: z.string().nullable(),
        }),
      ),
      keys: z.array(
        z.object({
          name: z.string(),
          type: z.enum(["PRIMARY KEY", "FOREIGN KEY", "UNIQUE"]),
          columns: z.array(z.string()),
        }),
      ),
    }),
  ),
});

export const businessQuestions = [
  "monthly_revenue",
  "top_products",
  "best_customers",
  "sales_by_city",
  "category_revenue",
  "average_order_value",
  "repeat_customers",
  "orders_by_month",
  "product_catalog",
  "recent_orders",
] as const;

export type BusinessQuestion = (typeof businessQuestions)[number];
export type CompareQuestion = "monthly_revenue" | "customer_city_conflicts";

type QuerySpec = {
  text: string;
  values: (string | number | null)[];
};

type QueryContext = {
  organizationId: string;
  month: string | undefined;
  limit: number;
};

type ColumnRow = QueryResultRow & {
  table_name: string;
  column_name: string;
  data_type: string;
  is_nullable: "YES" | "NO";
  column_default: string | null;
};

type KeyRow = QueryResultRow & {
  table_name: string;
  constraint_name: string;
  constraint_type: "PRIMARY KEY" | "FOREIGN KEY" | "UNIQUE";
  columns: string[] | null;
};

export class SalesSchemaNotReadyError extends Error {
  constructor() {
    super(
      "The sales schema is incomplete. Apply the numbered Neon migrations, then try again.",
    );
    this.name = "SalesSchemaNotReadyError";
  }
}

function firstDayOfMonth(month: string | undefined): string | null {
  return month ? `${month}-01` : null;
}

function queryFor(
  question: BusinessQuestion,
  { organizationId, month, limit }: QueryContext,
): QuerySpec {
  const monthStart = firstDayOfMonth(month);
  const queries: Record<BusinessQuestion, QuerySpec> = {
    monthly_revenue: {
      text: `
        WITH selected_month AS (
          SELECT COALESCE(
            $2::date,
            date_trunc('month', max(order_date))::date,
            date_trunc('month', CURRENT_DATE)::date
          ) AS starts_on
          FROM orders
          WHERE org_id = $1
        )
        SELECT
          selected_month.starts_on AS month,
          COALESCE(sum(item.quantity * item.unit_price), 0)::numeric(14, 2) AS revenue
        FROM selected_month
        LEFT JOIN orders AS sale
          ON sale.org_id = $1
          AND sale.order_date >= selected_month.starts_on
          AND sale.order_date < selected_month.starts_on + INTERVAL '1 month'
        LEFT JOIN order_items AS item
          ON item.org_id = sale.org_id AND item.order_id = sale.order_id
        GROUP BY selected_month.starts_on
      `,
      values: [organizationId, monthStart],
    },
    top_products: {
      text: `
        SELECT product.product_id, product.name,
          sum(item.quantity)::integer AS units_sold,
          sum(item.quantity * item.unit_price)::numeric(14, 2) AS revenue
        FROM order_items AS item
        INNER JOIN products AS product
          ON product.org_id = item.org_id AND product.product_id = item.product_id
        WHERE item.org_id = $1
        GROUP BY product.product_id, product.name
        ORDER BY revenue DESC, units_sold DESC, product.name
        LIMIT $2
      `,
      values: [organizationId, limit],
    },
    best_customers: {
      text: `
        SELECT customer.customer_id, customer.name,
          count(DISTINCT sale.order_id)::integer AS order_count,
          sum(item.quantity * item.unit_price)::numeric(14, 2) AS revenue
        FROM customers AS customer
        INNER JOIN orders AS sale
          ON sale.org_id = customer.org_id AND sale.customer_id = customer.customer_id
        INNER JOIN order_items AS item
          ON item.org_id = sale.org_id AND item.order_id = sale.order_id
        WHERE customer.org_id = $1
        GROUP BY customer.customer_id, customer.name
        ORDER BY revenue DESC, customer.name
        LIMIT $2
      `,
      values: [organizationId, limit],
    },
    sales_by_city: {
      text: `
        SELECT customer.city,
          count(DISTINCT sale.order_id)::integer AS order_count,
          sum(item.quantity * item.unit_price)::numeric(14, 2) AS revenue
        FROM customers AS customer
        INNER JOIN orders AS sale
          ON sale.org_id = customer.org_id AND sale.customer_id = customer.customer_id
        INNER JOIN order_items AS item
          ON item.org_id = sale.org_id AND item.order_id = sale.order_id
        WHERE customer.org_id = $1
        GROUP BY customer.city
        ORDER BY revenue DESC, customer.city
        LIMIT $2
      `,
      values: [organizationId, limit],
    },
    category_revenue: {
      text: `
        SELECT category.name AS category,
          sum(item.quantity * item.unit_price)::numeric(14, 2) AS revenue
        FROM order_items AS item
        INNER JOIN products AS product
          ON product.org_id = item.org_id AND product.product_id = item.product_id
        INNER JOIN categories AS category
          ON category.org_id = product.org_id AND category.category_id = product.category_id
        WHERE item.org_id = $1
        GROUP BY category.name
        ORDER BY revenue DESC, category.name
        LIMIT $2
      `,
      values: [organizationId, limit],
    },
    average_order_value: {
      text: `
        SELECT COALESCE(avg(order_totals.total), 0)::numeric(14, 2) AS average_order_value,
          count(*)::integer AS order_count
        FROM (
          SELECT sale.order_id, sum(item.quantity * item.unit_price) AS total
          FROM orders AS sale
          INNER JOIN order_items AS item
            ON item.org_id = sale.org_id AND item.order_id = sale.order_id
          WHERE sale.org_id = $1
          GROUP BY sale.order_id
        ) AS order_totals
      `,
      values: [organizationId],
    },
    repeat_customers: {
      text: `
        SELECT customer.customer_id, customer.name,
          count(DISTINCT sale.order_id)::integer AS order_count
        FROM customers AS customer
        INNER JOIN orders AS sale
          ON sale.org_id = customer.org_id AND sale.customer_id = customer.customer_id
        WHERE customer.org_id = $1
        GROUP BY customer.customer_id, customer.name
        HAVING count(DISTINCT sale.order_id) > 1
        ORDER BY order_count DESC, customer.name
        LIMIT $2
      `,
      values: [organizationId, limit],
    },
    orders_by_month: {
      text: `
        SELECT date_trunc('month', sale.order_date)::date AS month,
          count(DISTINCT sale.order_id)::integer AS order_count,
          sum(item.quantity * item.unit_price)::numeric(14, 2) AS revenue
        FROM orders AS sale
        INNER JOIN order_items AS item
          ON item.org_id = sale.org_id AND item.order_id = sale.order_id
        WHERE sale.org_id = $1
        GROUP BY date_trunc('month', sale.order_date)
        ORDER BY month DESC
        LIMIT $2
      `,
      values: [organizationId, limit],
    },
    product_catalog: {
      text: `
        SELECT product.product_id, product.name, category.name AS category,
          product.current_price
        FROM products AS product
        INNER JOIN categories AS category
          ON category.org_id = product.org_id AND category.category_id = product.category_id
        WHERE product.org_id = $1
        ORDER BY category.name, product.name
        LIMIT $2
      `,
      values: [organizationId, limit],
    },
    recent_orders: {
      text: `
        SELECT sale.order_id, sale.order_date, customer.name AS customer,
          sum(item.quantity * item.unit_price)::numeric(14, 2) AS total
        FROM orders AS sale
        INNER JOIN customers AS customer
          ON customer.org_id = sale.org_id AND customer.customer_id = sale.customer_id
        INNER JOIN order_items AS item
          ON item.org_id = sale.org_id AND item.order_id = sale.order_id
        WHERE sale.org_id = $1
        GROUP BY sale.order_id, sale.order_date, customer.name
        ORDER BY sale.order_date DESC, sale.order_id DESC
        LIMIT $2
      `,
      values: [organizationId, limit],
    },
  };

  return queries[question];
}

export async function answerBusinessQuestion(
  client: Client,
  organizationId: string,
  question: BusinessQuestion,
  month: string | undefined,
  limit: number,
): Promise<{ question: BusinessQuestion; rows: QueryResultRow[] }> {
  const query = queryFor(question, { organizationId, month, limit });
  const result = await client.query(query.text, query.values);
  return { question, rows: result.rows };
}

export async function describeSchema(client: Client) {
  const tables = [
    "customers",
    "categories",
    "products",
    "orders",
    "order_items",
  ];
  const columns = await client.query<ColumnRow>(
    `
      SELECT table_name, column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = ANY($1::text[])
      ORDER BY table_name, ordinal_position
    `,
    [tables],
  );
  const keys = await client.query<KeyRow>(
    `
      SELECT constraints.table_name, constraints.constraint_name,
        constraints.constraint_type,
        json_agg(key_columns.column_name ORDER BY key_columns.ordinal_position) AS columns
      FROM information_schema.table_constraints AS constraints
      LEFT JOIN information_schema.key_column_usage AS key_columns
        ON key_columns.constraint_catalog = constraints.constraint_catalog
        AND key_columns.constraint_schema = constraints.constraint_schema
        AND key_columns.constraint_name = constraints.constraint_name
        AND key_columns.table_name = constraints.table_name
      WHERE constraints.table_schema = 'public'
        AND constraints.table_name = ANY($1::text[])
        AND constraints.constraint_type IN ('PRIMARY KEY', 'FOREIGN KEY', 'UNIQUE')
      GROUP BY constraints.table_name, constraints.constraint_name, constraints.constraint_type
      ORDER BY constraints.table_name, constraints.constraint_type, constraints.constraint_name
    `,
    [tables],
  );
  const describedTables = new Set(
    columns.rows.map((column) => column.table_name),
  );
  if (tables.some((table) => !describedTables.has(table))) {
    throw new SalesSchemaNotReadyError();
  }

  return {
    tables: tables.map((name) => ({
      name,
      columns: columns.rows
        .filter((column) => column.table_name === name)
        .map(({ column_name, data_type, is_nullable, column_default }) => ({
          name: column_name,
          dataType: data_type,
          nullable: is_nullable === "YES",
          defaultValue: column_default,
        })),
      keys: keys.rows
        .filter((key) => key.table_name === name)
        .map(({ constraint_name, constraint_type, columns: keyColumns }) => ({
          name: constraint_name,
          type: constraint_type,
          columns: keyColumns ?? [],
        })),
    })),
  };
}

export async function compareDesigns(
  client: Client,
  organizationId: string,
  question: CompareQuestion,
  month: string | undefined,
) {
  if (question === "monthly_revenue") {
    const result = await client.query(
      `
        WITH selected_month AS (
          SELECT COALESCE(
            $2::date,
            date_trunc('month', max(order_date))::date,
            date_trunc('month', CURRENT_DATE)::date
          ) AS starts_on
          FROM orders
          WHERE org_id = $1
        ),
        flat_total AS (
          SELECT COALESCE(sum(sale.quantity * sale.unit_price), 0)::numeric(14, 2) AS revenue
          FROM staging.sales_1nf AS sale, selected_month
          WHERE sale.org_id = $1
            AND sale.order_date >= selected_month.starts_on
            AND sale.order_date < selected_month.starts_on + INTERVAL '1 month'
        ),
        normalized_total AS (
          SELECT COALESCE(sum(item.quantity * item.unit_price), 0)::numeric(14, 2) AS revenue
          FROM orders AS sale
          INNER JOIN order_items AS item
            ON item.org_id = sale.org_id AND item.order_id = sale.order_id
          CROSS JOIN selected_month
          WHERE sale.org_id = $1
            AND sale.order_date >= selected_month.starts_on
            AND sale.order_date < selected_month.starts_on + INTERVAL '1 month'
        )
        SELECT selected_month.starts_on AS month, flat_total.revenue AS flat_revenue,
          normalized_total.revenue AS normalized_revenue,
          normalized_total.revenue - flat_total.revenue AS difference
        FROM selected_month, flat_total, normalized_total
      `,
      [organizationId, firstDayOfMonth(month)],
    );
    return { question, rows: result.rows };
  }

  const result = await client.query(
    `
      WITH flat_cities AS (
        SELECT customer_id, max(customer_name) AS customer_name,
          array_agg(DISTINCT customer_city ORDER BY customer_city) AS historical_cities
        FROM staging.sales_1nf
        WHERE org_id = $1
        GROUP BY customer_id
        HAVING count(DISTINCT customer_city) > 1
      )
      SELECT flat_cities.customer_id, flat_cities.customer_name,
        flat_cities.historical_cities, customers.city AS normalized_city
      FROM flat_cities
      INNER JOIN customers
        ON customers.org_id = $1 AND customers.customer_id = flat_cities.customer_id
      ORDER BY flat_cities.customer_name
    `,
    [organizationId],
  );
  return { question, rows: result.rows };
}
