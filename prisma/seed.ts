import { PrismaClient } from "@prisma/client";
import productsData from "./products.json";
import { productInputSchema } from "../src/lib/products/schema";

const db = new PrismaClient();

/**
 * Fills an EMPTY catalogue from prisma/products.json, then never again.
 *
 * The database is the source of truth: products are added and edited at
 * /admin/products. This runs on every build (scripts/prepare-db.mjs), so if it
 * wrote to a catalogue that already has rows it would undo those edits — the
 * old seed upserted from the file and archived anything missing from it, which
 * would quietly take every admin-added product off sale at the next deploy.
 *
 * Each entry is parsed with the same schema the admin API uses, so a bad file
 * fails the seed instead of writing rows the shop cannot show.
 */
async function main() {
  const existing = await db.product.count();
  if (existing > 0) {
    console.log(`Catalogue has ${existing} product(s); seed skipped (edit at /admin/products).`);
    return;
  }

  const rows = productsData.map(({ id, ...entry }) => {
    const parsed = productInputSchema.safeParse({ demoLogin: [], ...entry });
    if (!parsed.success) {
      throw new Error(`products.json entry "${entry.slug}" is invalid: ${JSON.stringify(parsed.error.issues)}`);
    }
    return { id, ...parsed.data };
  });

  await db.product.createMany({ data: rows });
  console.log(`✓ Seeded ${rows.length} products into an empty catalogue`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
