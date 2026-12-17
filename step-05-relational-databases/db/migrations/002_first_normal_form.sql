CREATE TABLE staging.sales_1nf (
  org_id text NOT NULL,
  order_id text NOT NULL,
  order_date date NOT NULL,
  customer_id text NOT NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_city text NOT NULL,
  product_id text NOT NULL,
  product_name text NOT NULL,
  category_name text NOT NULL,
  quantity integer NOT NULL,
  unit_price numeric(12, 2) NOT NULL,
  PRIMARY KEY (org_id, order_id, product_id),
  CHECK (quantity > 0),
  CHECK (unit_price >= 0),
  CHECK (length(trim(product_name)) > 0),
  CHECK (length(trim(category_name)) > 0)
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM staging.flat_sales AS flat
    WHERE cardinality(string_to_array(flat.product_ids, '|')) <>
      cardinality(string_to_array(flat.product_names, '|'))
      OR cardinality(string_to_array(flat.product_ids, '|')) <>
      cardinality(string_to_array(flat.categories, '|'))
      OR cardinality(string_to_array(flat.product_ids, '|')) <>
      cardinality(string_to_array(flat.quantities, '|'))
      OR cardinality(string_to_array(flat.product_ids, '|')) <>
      cardinality(string_to_array(flat.unit_prices, '|'))
  ) THEN
    RAISE EXCEPTION 'A flat sales row has misaligned product values.';
  END IF;
END
$$;

INSERT INTO staging.sales_1nf (
  org_id, order_id, order_date, customer_id, customer_name,
  customer_email, customer_city, product_id, product_name,
  category_name, quantity, unit_price
)
SELECT
  flat.org_id,
  flat.order_id,
  flat.order_date,
  flat.customer_id,
  flat.customer_name,
  flat.customer_email,
  flat.customer_city,
  product_lists.ids[indexes.position],
  product_lists.names[indexes.position],
  product_lists.categories[indexes.position],
  product_lists.quantities[indexes.position]::integer,
  product_lists.unit_prices[indexes.position]::numeric(12, 2)
FROM staging.flat_sales AS flat
CROSS JOIN LATERAL (
  SELECT
    string_to_array(flat.product_ids, '|') AS ids,
    string_to_array(flat.product_names, '|') AS names,
    string_to_array(flat.categories, '|') AS categories,
    string_to_array(flat.quantities, '|') AS quantities,
    string_to_array(flat.unit_prices, '|') AS unit_prices
) AS product_lists
CROSS JOIN LATERAL generate_subscripts(product_lists.ids, 1) AS indexes(position);
