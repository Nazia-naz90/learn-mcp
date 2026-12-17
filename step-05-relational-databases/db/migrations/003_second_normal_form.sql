CREATE TABLE staging.orders_2nf (
  org_id text NOT NULL,
  order_id text NOT NULL,
  order_date date NOT NULL,
  customer_id text NOT NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_city text NOT NULL,
  PRIMARY KEY (org_id, order_id),
  CHECK (position('@' IN customer_email) > 1)
);

CREATE TABLE staging.products_2nf (
  org_id text NOT NULL,
  product_id text NOT NULL,
  product_name text NOT NULL,
  category_name text NOT NULL,
  current_price numeric(12, 2) NOT NULL,
  PRIMARY KEY (org_id, product_id),
  CHECK (length(trim(product_name)) > 0),
  CHECK (length(trim(category_name)) > 0),
  CHECK (current_price >= 0)
);

CREATE TABLE staging.order_items_2nf (
  org_id text NOT NULL,
  order_id text NOT NULL,
  product_id text NOT NULL,
  quantity integer NOT NULL,
  unit_price numeric(12, 2) NOT NULL,
  PRIMARY KEY (org_id, order_id, product_id),
  FOREIGN KEY (org_id, order_id)
    REFERENCES staging.orders_2nf (org_id, order_id),
  FOREIGN KEY (org_id, product_id)
    REFERENCES staging.products_2nf (org_id, product_id),
  CHECK (quantity > 0),
  CHECK (unit_price >= 0)
);

INSERT INTO staging.orders_2nf (
  org_id, order_id, order_date, customer_id, customer_name,
  customer_email, customer_city
)
SELECT DISTINCT
  org_id, order_id, order_date, customer_id, customer_name,
  customer_email, customer_city
FROM staging.sales_1nf;

INSERT INTO staging.products_2nf (
  org_id, product_id, product_name, category_name, current_price
)
SELECT DISTINCT ON (org_id, product_id)
  org_id, product_id, product_name, category_name, unit_price
FROM staging.sales_1nf
ORDER BY org_id, product_id, order_date DESC, order_id DESC;

INSERT INTO staging.order_items_2nf (
  org_id, order_id, product_id, quantity, unit_price
)
SELECT org_id, order_id, product_id, quantity, unit_price
FROM staging.sales_1nf;
