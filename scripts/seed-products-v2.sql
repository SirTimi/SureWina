-- The SureWina games (December 2026 line-up), loaded as PROPOSALS awaiting
-- approval on Admin -> Products. Nothing is sold until a Super Admin
-- approves each game and each draw time there. Every value is editable there
-- afterwards (with approval).
--
--   Daily:   Sure Classic N100, Sure BamBam N200, Sure Bonanza N500
--            Gold 90x, Silver 60x, Bronze 30x the ticket price (item or cash)
--            Draws 12:00 and 18:00 every day
--   Weekend: Sure Jumbo N1,500, Saturdays 20:00
--            Gold: electric bike (N1,300,000), Silver: items N100,000,
--            Bronze: items N50,000 (item or cash)
--   Sure Jackpot (N2,500) is not loaded: it starts later. Create it on
--   Admin -> Products when it is due.
--
-- PROVISIONAL, to be confirmed before approving:
--   * 50% of sales to the prize pool.
--   * Pool shares: daily Gold 20% / Silver 30% / Bronze 50%;
--     Jumbo Gold 40% / Silver 30% / Bronze 30%.
--   * Minimum pool N0 (no company guarantee): winners come from sales only.
--     A minimum pool is guaranteed per draw, per state, even with no sales.
--   * Jumbo at 20:00 Saturday, sales close 19:00.
--
-- It also removes the earlier proposals from seed-products.sql (SW100,
-- SW200, SW500, SW1000, JP500, JP1000) if they were never approved and have
-- no draws. Anything approved or with draws is left alone and listed.
--
-- Safe to run twice. Run on the app server:
--   set -a; . /root/surewina-secrets/migrator.env; set +a
--   psql "${DATABASE_URL%%\?*}" -v ON_ERROR_STOP=1 -f /opt/surewina/scripts/seed-products-v2.sql

BEGIN;

-- 1. Retire the earlier, never-approved proposals.
CREATE TEMP TABLE old_seed ON COMMIT DROP AS
SELECT p.product_id, p.code
FROM products p
WHERE p.code IN ('SW100', 'SW200', 'SW500', 'SW1000', 'JP500', 'JP1000')
  AND p.created_by_admin_id = 'system-seed'
  AND p.approved_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM draws d WHERE d.product_id = p.product_id)
  AND NOT EXISTS (
    SELECT 1 FROM draw_templates t
    WHERE t.product_id = p.product_id AND t.status NOT IN ('PENDING_APPROVAL', 'REJECTED', 'DRAFT')
  );

DELETE FROM draw_templates WHERE product_id IN (SELECT product_id FROM old_seed);
DELETE FROM products WHERE product_id IN (SELECT product_id FROM old_seed);

-- 2. Daily games.
INSERT INTO products (product_id, code, name, ticket_label, kind, active,
  ticket_price_ngn, prize_description, prize_model, pool_payout_bp,
  pool_minimum_ngn, pool_revenue_basis, prize_tiers, created_by_admin_id,
  pending_change, pending_proposed_by, pending_proposed_at, updated_at)
SELECT gen_random_uuid()::text, g.code, g.name, g.label, 'DAILY_STANDARD', false,
  g.price,
  'Items worth up to ₦' || to_char(g.price * 90, 'FM999,999,999') || ', or the cash',
  'POOL', 5000, 0, 'GROSS',
  jsonb_build_array(
    jsonb_build_object('tierNo', 1, 'name', 'Gold',   'active', true, 'allocationBp', 2000, 'winnerCount', null, 'prizePerWinnerNgn', g.price * 90,
      'prizeDescription', 'Item worth ₦' || to_char(g.price * 90, 'FM999,999,999'), 'itemPrize', true),
    jsonb_build_object('tierNo', 2, 'name', 'Silver', 'active', true, 'allocationBp', 3000, 'winnerCount', null, 'prizePerWinnerNgn', g.price * 60,
      'prizeDescription', 'Item worth ₦' || to_char(g.price * 60, 'FM999,999,999'), 'itemPrize', true),
    jsonb_build_object('tierNo', 3, 'name', 'Bronze', 'active', true, 'allocationBp', 5000, 'winnerCount', null, 'prizePerWinnerNgn', g.price * 30,
      'prizeDescription', 'Item worth ₦' || to_char(g.price * 30, 'FM999,999,999'), 'itemPrize', true)
  ),
  'system-seed', '{"create": true}'::jsonb, 'system-seed', now(), now()
FROM (VALUES
  ('CLASSIC', 'Sure Classic', 'SURE CLASSIC', 100),
  ('BAMBAM',  'Sure BamBam',  'SURE BAMBAM',  200),
  ('BONANZA', 'Sure Bonanza', 'SURE BONANZA', 500)
) AS g(code, name, label, price)
ON CONFLICT (code) DO NOTHING;

-- 3. Weekend game: a prize pool, so winners grow with players.
INSERT INTO products (product_id, code, name, ticket_label, kind, active,
  ticket_price_ngn, prize_description, prize_model, pool_payout_bp,
  pool_minimum_ngn, pool_revenue_basis, prize_tiers, created_by_admin_id,
  pending_change, pending_proposed_by, pending_proposed_at, updated_at)
VALUES (gen_random_uuid()::text, 'JUMBO', 'Sure Jumbo', 'SURE JUMBO', 'SATURDAY_JACKPOT', false,
  1500, 'Win an electric bike, or the cash', 'POOL', 5000, 0, 'GROSS',
  '[{"tierNo":1,"name":"Gold","active":true,"allocationBp":4000,"winnerCount":null,"prizePerWinnerNgn":1300000,"prizeDescription":"Electric bike","itemPrize":true},
    {"tierNo":2,"name":"Silver","active":true,"allocationBp":3000,"winnerCount":null,"prizePerWinnerNgn":100000,"prizeDescription":"Items worth ₦100,000","itemPrize":true},
    {"tierNo":3,"name":"Bronze","active":true,"allocationBp":3000,"winnerCount":null,"prizePerWinnerNgn":50000,"prizeDescription":"Items worth ₦50,000","itemPrize":true}]'::jsonb,
  'system-seed', '{"create": true}'::jsonb, 'system-seed', now(), now())
ON CONFLICT (code) DO NOTHING;

-- 4. Draw times, awaiting approval. Daily: 12:00 (sales 19:00 the day before
-- to 11:00) and 18:00 (sales 13:00 to 17:00). Jumbo: Saturday 20:00, sales
-- open when the draw is created and close at 19:00.
INSERT INTO draw_templates (template_id, template_type, product_id, slot_code,
  label, prize_description, prize_value_ngn, ticket_price_ngn,
  sales_open_minutes_wat, sales_open_previous_day, cutoff_minutes_wat,
  scheduled_minutes_wat, weekdays, version, status, effective_from,
  created_by_admin_id, updated_at)
SELECT gen_random_uuid()::text,
  CASE WHEN p.kind = 'SATURDAY_JACKPOT' THEN 'SATURDAY_JACKPOT'::"DrawTemplateType" ELSE 'DAILY_STANDARD'::"DrawTemplateType" END,
  p.product_id, s.slot, p.name || ' ' || s.slot, p.prize_description,
  1, p.ticket_price_ngn,
  s.opens, s.prev_day, s.cutoff, s.draw_at, s.days, 1, 'PENDING_APPROVAL', now(),
  'system-seed', now()
FROM products p
JOIN (VALUES
  ('DAILY', 'NOON',     1140, true,  660,  720,  ARRAY[0,1,2,3,4,5,6]),
  ('DAILY', 'EVENING',  780,  false, 1020, 1080, ARRAY[0,1,2,3,4,5,6]),
  ('JUMBO', 'SATURDAY', NULL, false, 1140, 1200, ARRAY[6])
) AS s(applies_to, slot, opens, prev_day, cutoff, draw_at, days)
  ON (s.applies_to = 'DAILY' AND p.code IN ('CLASSIC', 'BAMBAM', 'BONANZA')) OR s.applies_to = p.code
WHERE NOT EXISTS (
  SELECT 1 FROM draw_templates t
  WHERE t.product_id = p.product_id AND t.slot_code = s.slot
    AND t.status IN ('ACTIVE', 'PENDING_APPROVAL')
);

-- What was removed, and what is now awaiting approval.
SELECT 'removed earlier proposal' AS note, code FROM old_seed ORDER BY code;

SELECT p.code, p.name, p.ticket_price_ngn AS price, p.prize_model,
       (p.pending_change IS NOT NULL) AS awaiting_approval,
       string_agg(t.slot_code || CASE WHEN t.status = 'PENDING_APPROVAL' THEN ' (awaiting approval)' ELSE '' END, ', ' ORDER BY t.slot_code) AS draw_times
FROM products p
LEFT JOIN draw_templates t ON t.product_id = p.product_id AND t.status IN ('ACTIVE', 'PENDING_APPROVAL')
GROUP BY p.code, p.name, p.kind, p.ticket_price_ngn, p.prize_model, p.pending_change
ORDER BY p.kind, p.ticket_price_ngn;

COMMIT;
