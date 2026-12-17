-- Update anomaly: the same customer's city disagrees across spreadsheet rows.
SELECT customer_id, customer_name,
  array_agg(DISTINCT customer_city ORDER BY customer_city) AS recorded_cities,
  count(*) AS repeated_rows
FROM staging.flat_sales
WHERE org_id = '00000000-0000-4000-8000-000000000001'
GROUP BY customer_id, customer_name
HAVING count(DISTINCT customer_city) > 1
ORDER BY customer_name;

-- Insert anomaly: the flat order sheet has no independent product catalogue.
SELECT
  'P-NEW' AS proposed_product_id,
  NOT EXISTS (
    SELECT 1
    FROM staging.flat_sales
    WHERE org_id = '00000000-0000-4000-8000-000000000001'
      AND product_ids LIKE '%P-NEW%'
  ) AS product_has_no_sales_row,
  'A product cannot be recorded here without also inventing an order and customer.' AS explanation;

-- Delete anomaly: removing a product's only sales line would remove its only copy.
SELECT product_id, product_name, count(*) AS sales_lines
FROM staging.sales_1nf
WHERE org_id = '00000000-0000-4000-8000-000000000001'
GROUP BY product_id, product_name
HAVING count(*) = 1
ORDER BY product_name;
