CREATE SCHEMA staging;

CREATE TABLE staging.flat_sales (
  org_id text NOT NULL,
  source_row_id text NOT NULL,
  order_id text NOT NULL,
  order_date date NOT NULL,
  customer_id text NOT NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_city text NOT NULL,
  product_ids text NOT NULL,
  product_names text NOT NULL,
  categories text NOT NULL,
  quantities text NOT NULL,
  unit_prices text NOT NULL,
  PRIMARY KEY (org_id, source_row_id),
  CHECK (length(trim(customer_name)) > 0),
  CHECK (position('@' IN customer_email) > 1),
  CHECK (length(trim(customer_city)) > 0)
);

INSERT INTO staging.flat_sales (
  org_id, source_row_id, order_id, order_date, customer_id,
  customer_name, customer_email, customer_city, product_ids,
  product_names, categories, quantities, unit_prices
) VALUES
  ('00000000-0000-4000-8000-000000000001', 'src-001', 'SO-2025-12-001', '2025-12-04', 'C-001', 'Amina Boutique', 'amina.boutique@example.test', 'Karachi', 'P-001', 'Classic Kurta', 'Casual Wear', '2', '120.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-002', 'SO-2026-01-002', '2026-01-08', 'C-002', 'Sadia Styles', 'sadia.styles@example.test', 'Lahore', 'P-002', 'Silk Scarf', 'Accessories', '3', '45.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-003', 'SO-2026-02-003', '2026-02-11', 'C-003', 'City Loom', 'city.loom@example.test', 'Islamabad', 'P-003', 'Embroidered Dress', 'Formal Wear', '2', '80.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-004', 'SO-2026-03-004', '2026-03-19', 'C-001', 'Amina Boutique', 'amina.boutique@example.test', 'Karachi', 'P-001', 'Classic Kurta', 'Casual Wear', '1', '120.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-015', 'SO-2026-03-015', '2026-03-26', 'C-004', 'Noor Atelier', 'noor.atelier@example.test', 'Peshawar', 'P-005', 'Linen Dress', 'Formal Wear', '1', '95.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-005', 'SO-2026-04-005', '2026-04-03', 'C-002', 'Sadia Styles', 'sadia.styles@example.test', 'Lahore', 'P-004', 'Cotton Tote', 'Accessories', '4', '30.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-006', 'SO-2026-05-006', '2026-05-14', 'C-001', 'Amina Boutique', 'amina.boutique@example.test', 'Karachi', 'P-001|P-002', 'Classic Kurta|Silk Scarf', 'Casual Wear|Accessories', '2|3', '125.00|45.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-007', 'SO-2026-06-007', '2026-06-08', 'C-003', 'City Loom', 'city.loom@example.test', 'Islamabad', 'P-003', 'Embroidered Dress', 'Formal Wear', '1', '80.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-008', 'SO-2026-07-008', '2026-07-26', 'C-002', 'Sadia Styles', 'sadia.styles@example.test', 'Lahore', 'P-004', 'Cotton Tote', 'Accessories', '5', '30.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-009', 'SO-2026-08-009', '2026-08-03', 'C-001', 'Amina Boutique', 'amina.boutique@example.test', 'Karachi', 'P-002', 'Silk Scarf', 'Accessories', '2', '45.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-010', 'SO-2026-09-010', '2026-09-11', 'C-003', 'City Loom', 'city.loom@example.test', 'Islamabad', 'P-001|P-003', 'Classic Kurta|Embroidered Dress', 'Casual Wear|Formal Wear', '1|2', '130.00|80.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-011', 'SO-2026-10-011', '2026-10-05', 'C-002', 'Sadia Styles', 'sadia.styles@example.test', 'Lahore', 'P-004', 'Cotton Tote', 'Accessories', '3', '32.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-012', 'SO-2026-11-012', '2026-11-07', 'C-001', 'Amina Boutique', 'amina.boutique@example.test', 'Lahore', 'P-001|P-002|P-004', 'Classic Kurta|Silk Scarf|Cotton Tote', 'Casual Wear|Accessories|Accessories', '1|2|2', '130.00|45.00|32.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-013', 'SO-2026-11-013', '2026-11-20', 'C-003', 'City Loom', 'city.loom@example.test', 'Islamabad', 'P-003', 'Embroidered Dress', 'Formal Wear', '4', '85.00'),
  ('00000000-0000-4000-8000-000000000001', 'src-014', 'SO-2026-11-014', '2026-11-28', 'C-002', 'Sadia Styles', 'sadia.styles@example.test', 'Lahore', 'P-001', 'Classic Kurta', 'Casual Wear', '2', '130.00');
