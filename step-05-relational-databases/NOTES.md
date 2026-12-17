https://learn-mcp-step-05.hackathon-mcp-helo-world.workers.dev/mcp (planned; confirm after deployment)

# Step 05 notes

The URL above is planned from the Step 04 Worker hostname. Replace it with the verified live `/mcp` URL after deployment approval.

## Normalization walkthrough

### Starting point: `staging.flat_sales`

The imported spreadsheet repeats customer name, email and city, plus product name, category and price. Some source cells contain pipe-separated product values, so the input also contains repeating groups. This makes updates risky: one customer's city can disagree across rows, and changing a product name requires finding every copy.

### First normal form (1NF): one value per cell

The first migration keeps the source rows for comparison. The next migration splits each pipe-separated product list into one row per order and product in `staging.sales_1nf`. Product, quantity and price at each position stay together. The composite key `(org_id, order_id, product_id)` identifies each resulting line, and the migration refuses lists whose values do not line up.

The 1NF table still repeats customer and product facts on every sale line. It fixes repeating groups, but it does not yet remove partial or transitive dependencies.

### Second normal form (2NF): depend on the whole key

The next migration creates `staging.orders_2nf`, `staging.products_2nf` and `staging.order_items_2nf`. Order facts belong with the order key, product facts belong with the product key, and quantity and sale price belong with the full `(org_id, order_id, product_id)` key. This removes product details that depended on only part of the order-line key.

Customer name, email and city still repeat on different orders, and product category names still repeat in product rows. Those are facts about other entities, so 2NF is not the final design.

### Third normal form (3NF): facts belong to the entity they describe

The final migration creates `customers`, `categories`, `products`, `orders` and `order_items`. Customer details are stored once in `customers`; each product refers to a company-owned category; each order refers to a company-owned customer; and each line refers to a company-owned order and product. Every primary and foreign key carries `org_id`, so one company's row cannot reference another company's row.

`unit_price` stays on `order_items` as an intentional historical copy: changing today's catalog price must not rewrite the price a customer paid on an earlier order. `products.current_price` is the current catalog value.

The demo data includes Amina Boutique's older Karachi address and newer Lahore address. The normalized `customers` row keeps the latest city, while `compare_designs` can show the conflicting historical values from the old sales layout. Monthly revenue from the 1NF data and final tables should match.

Read-only queries for the spreadsheet's update, insert and delete anomalies are in `db/queries/flat_sales_anomalies.sql`.

## Entity relationship diagram

```mermaid
erDiagram
  CUSTOMERS {
    text org_id PK
    text customer_id PK
    text name
    text email UK
    text city
  }
  CATEGORIES {
    text org_id PK
    text category_id PK
    text name UK
  }
  PRODUCTS {
    text org_id PK
    text product_id PK
    text category_id FK
    text name
    numeric current_price
  }
  ORDERS {
    text org_id PK
    text order_id PK
    text customer_id FK
    date order_date
  }
  ORDER_ITEMS {
    text org_id PK, FK
    text order_id PK, FK
    text product_id PK, FK
    integer quantity
    numeric unit_price
  }
  CUSTOMERS ||--o{ ORDERS : places
  CATEGORIES ||--o{ PRODUCTS : groups
  ORDERS ||--|{ ORDER_ITEMS : contains
  PRODUCTS ||--o{ ORDER_ITEMS : appears_in
```

## Screenshots

- [ChatGPT 00](./src/data/chatgpt_00.jpg)
- [ChatGPT 01](./src/data/chatgpt_01.jpg)
- [ChatGPT 02](./src/data/chatgpt_02.jpg)
- [ChatGPT 03](./src/data/chatgpt_03.jpg)
- [Claude 00](./src/data/claude_00.jpg)
- [Claude 01](./src/data/claude_01.jpg)
- [Claude 02](./src/data/claude_02.jpg)
- [Claude 03](./src/data/claude_03.jpg)
- [Claude 04](./src/data/claude_04.jpg)



## Practice questions

Practice: [write your answers here before opening the answer key]

## Client checks and evidence

- Claude: [add the screenshot filename after testing]
- ChatGPT: [add the screenshot filename after testing]
- Migrations/test database: [record the disposable test branch used]

## Reflection

What I learned: [write this in your own words]
What was hard and how I got past it: [write this in your own words]
What I will learn next on my own: [write this in your own words]
