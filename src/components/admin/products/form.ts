import type { Product } from "@/types/shop";
import { productInputSchema, type ProductInput } from "@/lib/products/schema";

/**
 * The editor works on strings; lists are one item per line and demo logins
 * are "role | email | password" per line. toInput turns them back into a
 * ProductInput, which the same schema as the API then checks.
 */
export type FormState = Record<
  | "title" | "slug" | "category" | "status" | "price" | "shortDescription" | "longDescription"
  | "thumbnail" | "images" | "demoUrl" | "demoLogin" | "techStack" | "features" | "deliverables",
  string
> & { featured: boolean };

export const EMPTY_FORM: FormState = {
  title: "", slug: "", category: "fullstack", status: "draft", price: "", shortDescription: "", longDescription: "",
  thumbnail: "", images: "", demoUrl: "", demoLogin: "", techStack: "", features: "", deliverables: "", featured: false,
};

export const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

export function fromProduct(p: Product): FormState {
  return {
    title: p.title,
    slug: p.slug,
    category: p.category,
    status: p.status,
    price: String(p.price),
    shortDescription: p.shortDescription,
    longDescription: p.longDescription,
    thumbnail: p.thumbnail ?? "",
    images: p.images.join("\n"),
    demoUrl: p.demoUrl ?? "",
    demoLogin: p.demoLogin.map((d) => `${d.role} | ${d.email} | ${d.password}`).join("\n"),
    techStack: p.techStack.join("\n"),
    features: p.features.join("\n"),
    deliverables: p.deliverables.join("\n"),
    featured: p.featured,
  };
}

export function toInput(f: FormState): unknown {
  return {
    title: f.title,
    slug: f.slug,
    category: f.category,
    status: f.status,
    // Plain decimal only (Number() alone would accept "0x10" or "1e3"); the schema
    // then says "Whole baht only" for 1500.5 and "too small" for -1.
    price: /^\s*-?\d+(\.\d+)?\s*$/.test(f.price) ? Number(f.price) : NaN,
    shortDescription: f.shortDescription,
    longDescription: f.longDescription,
    thumbnail: f.thumbnail.trim() || null,
    images: lines(f.images),
    demoUrl: f.demoUrl.trim() || null,
    demoLogin: lines(f.demoLogin).map((l) => {
      // Role and email hold no "|"; everything after the second one is the password, "|" included.
      const [role = "", email = "", ...rest] = l.split("|");
      return { role: role.trim(), email: email.trim(), password: rest.join("|").trim() };
    }),
    techStack: lines(f.techStack),
    features: lines(f.features),
    deliverables: lines(f.deliverables),
    featured: f.featured,
  };
}

export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

/** A product as the API accepts it again, for one-click changes such as archive or feature. */
export function asInput(p: Product, patch: Partial<ProductInput>): ProductInput {
  return productInputSchema.parse({ ...p, ...patch });
}

/** Save through the admin API; throws an Error carrying the API's one-line message. */
export async function saveProduct(id: string | null, input: ProductInput): Promise<Product> {
  const res = await fetch(id ? `/api/admin/products/${id}` : "/api/admin/products", {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : `Save failed (HTTP ${res.status})`);
  return data as Product;
}
