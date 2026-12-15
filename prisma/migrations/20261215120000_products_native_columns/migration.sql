-- Products move from products.json to the database as the source of truth, so
-- the columns stop carrying SQLite-era JSON text.
--
-- Hand-written, not `migrate diff` output: the generated script drops and
-- re-adds the array columns, which empties them. Each array is added beside
-- the old TEXT column, filled from its JSON, and only then swapped in. The end
-- state matches what Prisma generates for the schema (TEXT[] DEFAULT
-- ARRAY[]::TEXT[], JSONB NOT NULL DEFAULT '[]', INTEGER money), so no drift.
--
-- Not backward compatible, and there is no down migration: once this runs,
-- the previous deployment's /api/shop/products fails (its Prisma client reads
-- these columns as String). It applies at the start of the build, so the old
-- deployment 500s on /shop for the build's few minutes. Recovery is forward
-- only — do not Instant-Rollback to a deployment from before this migration;
-- restore with a Neon point-in-time branch if the data itself is wrong.

-- 1. JSON text -> TEXT[]. Bad or empty JSON becomes an empty array rather
--    than failing the deploy.
CREATE FUNCTION "_tmp_json_text_array"(src TEXT) RETURNS TEXT[] AS $$
BEGIN
  IF src IS NULL OR btrim(src) = '' THEN RETURN ARRAY[]::TEXT[]; END IF;
  RETURN ARRAY(SELECT jsonb_array_elements_text(src::jsonb));
EXCEPTION WHEN others THEN
  RETURN ARRAY[]::TEXT[];
END;
$$ LANGUAGE plpgsql IMMUTABLE;

ALTER TABLE "Product"
  ADD COLUMN "images_next"       TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "techStack_next"    TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "features_next"     TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "deliverables_next" TEXT[] DEFAULT ARRAY[]::TEXT[];

UPDATE "Product" SET
  "images_next"       = "_tmp_json_text_array"("images"),
  "techStack_next"    = "_tmp_json_text_array"("techStack"),
  "features_next"     = "_tmp_json_text_array"("features"),
  "deliverables_next" = "_tmp_json_text_array"("deliverables");

ALTER TABLE "Product"
  DROP COLUMN "images",
  DROP COLUMN "techStack",
  DROP COLUMN "features",
  DROP COLUMN "deliverables";

ALTER TABLE "Product" RENAME COLUMN "images_next" TO "images";
ALTER TABLE "Product" RENAME COLUMN "techStack_next" TO "techStack";
ALTER TABLE "Product" RENAME COLUMN "features_next" TO "features";
ALTER TABLE "Product" RENAME COLUMN "deliverables_next" TO "deliverables";

DROP FUNCTION "_tmp_json_text_array"(TEXT);

-- 2. Demo accounts. products.json always had them, but the old seed never
--    wrote them, so the shop's "try the demo" logins never showed. Filled here
--    once, because the seed no longer touches a catalogue that has rows.
ALTER TABLE "Product" ADD COLUMN "demoLogin" JSONB NOT NULL DEFAULT '[]';

UPDATE "Product" SET "demoLogin" = '[{"role":"Admin","email":"admin@wms.com","password":"admin123"},{"role":"Manager","email":"manager@wms.com","password":"manager123"},{"role":"Picker","email":"picker@wms.com","password":"picker123"}]'::jsonb WHERE "slug" = 'enterprise-wms';
UPDATE "Product" SET "demoLogin" = '[{"role":"Admin","email":"admin@futurepos.com","password":"admin123"},{"role":"Branch manager","email":"manager@futurepos.com","password":"manager123"},{"role":"Cashier","email":"cashier@futurepos.com","password":"cashier123"}]'::jsonb WHERE "slug" = 'pos-system';
UPDATE "Product" SET "demoLogin" = '[{"role":"Admin","email":"admin@futurecrm.com","password":"admin123"}]'::jsonb WHERE "slug" = 'enterprise-crm';
UPDATE "Product" SET "demoLogin" = '[{"role":"Admin","email":"admin@futuretms.com","password":"admin123"}]'::jsonb WHERE "slug" = 'enterprise-tms';
UPDATE "Product" SET "demoLogin" = '[{"role":"Admin","email":"admin@futureims.com","password":"admin123"},{"role":"Manager","email":"manager@futureims.com","password":"manager123"},{"role":"Supervisor","email":"supervisor@futureims.com","password":"supervisor123"}]'::jsonb WHERE "slug" = 'enterprise-ims';
UPDATE "Product" SET "demoLogin" = '[{"role":"Admin","email":"admin@futurescms.com","password":"admin123"},{"role":"Procurement","email":"procurement@futurescms.com","password":"manager123"},{"role":"Planner","email":"planner@futurescms.com","password":"planner123"}]'::jsonb WHERE "slug" = 'enterprise-scms';
UPDATE "Product" SET "demoLogin" = '[{"role":"Admin","email":"admin@futurepms.com","password":"admin123"},{"role":"Manager","email":"manager@futurepms.com","password":"manager123"},{"role":"Engineer","email":"engineer@futurepms.com","password":"engineer123"}]'::jsonb WHERE "slug" = 'enterprise-pms';
UPDATE "Product" SET "demoLogin" = '[{"role":"Admin","email":"admin@futuredash.com","password":"admin123"},{"role":"Analyst","email":"analyst@futuredash.com","password":"analyst123"}]'::jsonb WHERE "slug" = 'enterprise-dashboard';
UPDATE "Product" SET "demoLogin" = '[{"role":"Shop admin","email":"admin@shop.com","password":"admin1234"},{"role":"Customer","email":"customer@example.com","password":"test1234"}]'::jsonb WHERE "slug" = 'ecommerce-suite';

-- 3. Money in whole baht. Every price so far is a whole number; round() only
--    guards against a stray fraction.
ALTER TABLE "Product"   ALTER COLUMN "price"       SET DATA TYPE INTEGER USING round("price")::INTEGER;
ALTER TABLE "Order"     ALTER COLUMN "totalAmount" SET DATA TYPE INTEGER USING round("totalAmount")::INTEGER;
ALTER TABLE "OrderItem" ALTER COLUMN "price"       SET DATA TYPE INTEGER USING round("price")::INTEGER;

-- 4. Checkout rate limit: orders per buyer address per hour.
ALTER TABLE "Order" ADD COLUMN "ipHash" TEXT;
CREATE INDEX "Order_ipHash_createdAt_idx" ON "Order"("ipHash", "createdAt");
