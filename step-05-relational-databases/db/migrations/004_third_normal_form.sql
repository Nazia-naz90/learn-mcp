CREATE TABLE customers (
  org_id text NOT NULL,
  customer_id text NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  city text NOT NULL,
  PRIMARY KEY (org_id, customer_id),
  UNIQUE (org_id, email),
  CHECK (length(trim(name)) > 0),
  CHECK (position('@' IN email) > 1),
  CHECK (length(trim(city)) > 0)
);

CREATE TABLE categories (
  org_id text NOT NULL,
  category_id text NOT NULL,
  name text NOT NULL,
  PRIMARY KEY (org_id, category_id),
  UNIQUE (org_id, name),
  CHECK (length(trim(name)) > 0)
);

CREATE TABLE products (
  org_id text NOT NULL,
  product_id text NOT NULL,
  category_id text NOT NULL,
  name text NOT NULL,
  current_price numeric(12, 2) NOT NULL,
  PRIMARY KEY (org_id, product_id),
  UNIQUE (org_id, name),
  FOREIGN KEY (org_id, category_id)
    REFERENCES categories (org_id, category_id),
  CHECK (length(trim(name)) > 0),
  CHECK (current_price >= 0)
);

CREATE TABLE orders (
  org_id text NOT NULL,
  order_id text NOT NULL,
  customer_id text NOT NULL,
  order_date date NOT NULL,
  PRIMARY KEY (org_id, order_id),
  FOREIGN KEY (org_id, customer_id)
    REFERENCES customers (org_id, customer_id)
);

CREATE TABLE order_items (
  org_id text NOT NULL,
  order_id text NOT NULL,
  product_id text NOT NULL,
  quantity integer NOT NULL,
  unit_price numeric(12, 2) NOT NULL,
  PRIMARY KEY (org_id, order_id, product_id),
  FOREIGN KEY (org_id, order_id)
    REFERENCES orders (org_id, order_id),
  FOREIGN KEY (org_id, product_id)
    REFERENCES products (org_id, product_id),
  CHECK (quantity > 0),
  CHECK (unit_price >= 0)
);

INSERT INTO customers (org_id, customer_id, name, email, city)
SELECT DISTINCT ON (org_id, customer_id)
  org_id, customer_id, customer_name, customer_email, customer_city
FROM staging.sales_1nf
ORDER BY org_id, customer_id, order_date DESC, order_id DESC;

INSERT INTO categories (org_id, category_id, name)
SELECT DISTINCT
  org_id,
  lower(regexp_replace(trim(category_name), '[^a-zA-Z0-9]+', '-', 'g')),
  trim(category_name)
FROM staging.products_2nf;

INSERT INTO products (org_id, product_id, category_id, name, current_price)
SELECT
  product.org_id,
  product.product_id,
  lower(regexp_replace(trim(product.category_name), '[^a-zA-Z0-9]+', '-', 'g')),
  product.product_name,
  product.current_price
FROM staging.products_2nf AS product;

INSERT INTO orders (org_id, order_id, customer_id, order_date)
SELECT org_id, order_id, customer_id, order_date
FROM staging.orders_2nf;

INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT org_id, order_id, product_id, quantity, unit_price
FROM staging.order_items_2nf;
