import { revalidatePath } from "next/cache";
import type { Product as ProductRow } from "@prisma/client";
import type { Product } from "@/types/shop";
import { PRODUCT_CATEGORIES, PRODUCT_STATUSES, demoLoginSchema } from "@/lib/products/schema";

const oneOf = <T extends string>(allowed: readonly T[], value: string, fallback: T): T =>
  (allowed as readonly string[]).includes(value) ? (value as T) : fallback;

/** A database row as the API sends it. Rows written before the schema existed are coerced, not trusted. */
export function toProduct(row: ProductRow): Product {
  const demo = demoLoginSchema.safeParse(row.demoLogin);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: oneOf(PRODUCT_CATEGORIES, row.category, "fullstack"),
    shortDescription: row.shortDescription ?? "",
    longDescription: row.longDescription ?? "",
    price: row.price,
    currency: row.currency,
    thumbnail: row.thumbnail,
    images: row.images,
    demoUrl: row.demoUrl,
    demoLogin: demo.success ? demo.data : [],
    techStack: row.techStack,
    features: row.features,
    deliverables: row.deliverables,
    status: oneOf(PRODUCT_STATUSES, row.status, "draft"),
    featured: row.featured,
  };
}

/**
 * The home page lists the catalogue and is rendered statically, so a write
 * has to refresh it. The shop pages read the API on each visit and need
 * nothing. A failure leaves the home page stale until the next deploy; the
 * write itself already succeeded, so it is logged rather than turned into a 500.
 */
export function revalidateCatalogue(): void {
  try {
    revalidatePath("/");
  } catch (error) {
    console.warn("[products] home page not revalidated:", error instanceof Error ? error.message : error);
  }
}
