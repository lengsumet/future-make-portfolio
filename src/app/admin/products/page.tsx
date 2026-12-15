"use client";

import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { Product } from "@/types/shop";
import { FaExternalLinkAlt, FaPen, FaPlus, FaStar } from "react-icons/fa";
import { Skeleton, LoadingRegion } from "@/components/ui/Skeleton";
import { PageHeader, Panel, StatusPill } from "@/components/admin/AdminKit";
import {
  PRODUCT_CATEGORIES,
  PRODUCT_STATUSES,
  firstIssue,
  productInputSchema,
  type ProductInput,
} from "@/lib/products/schema";

const field =
  "w-full rounded-xl border border-[var(--border-strong-visible)] bg-[var(--surface-2)] px-3.5 py-2 text-sm text-[var(--text-1)] placeholder:text-[var(--text-4)] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40";
const labelCls = "mb-1.5 block font-mono text-2xs uppercase tracking-[0.12em] text-[var(--text-3)]";
const pill =
  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50";
const primary = `${pill} bg-[var(--text-1)] text-[var(--background)] hover:opacity-90`;
const ghost = `${pill} border border-[var(--border-mid)] text-[var(--text-2)] hover:bg-white/[0.04] hover:text-[var(--text-1)]`;

/**
 * The form edits strings; lists are one item per line and demo logins are
 * "role | email | password" per line. toInput turns them into a ProductInput,
 * which the same schema as the API then checks.
 */
type FormState = Record<
  | "title" | "slug" | "category" | "status" | "price" | "shortDescription" | "longDescription"
  | "thumbnail" | "images" | "demoUrl" | "demoLogin" | "techStack" | "features" | "deliverables",
  string
> & { featured: boolean };

const EMPTY: FormState = {
  title: "", slug: "", category: "fullstack", status: "draft", price: "", shortDescription: "", longDescription: "",
  thumbnail: "", images: "", demoUrl: "", demoLogin: "", techStack: "", features: "", deliverables: "", featured: false,
};

const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

function fromProduct(p: Product): FormState {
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

function toInput(f: FormState): unknown {
  return {
    title: f.title,
    slug: f.slug,
    category: f.category,
    status: f.status,
    price: f.price.trim() === "" ? NaN : Number(f.price),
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

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

function ProductForm({
  editing,
  onSaved,
  onCancel,
}: {
  editing: Product | null;
  onSaved: (p: Product) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<FormState>(editing ? fromProduct(editing) : EMPTY);
  // A new product's slug follows its title until the admin types a slug.
  const [slugTouched, setSlugTouched] = useState(!!editing);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value, ...(key === "title" && !slugTouched ? { slug: slugify(value) } : {}) }));
    if (key === "slug") setSlugTouched(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = productInputSchema.safeParse(toInput(form));
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    setError("");
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/admin/products/${editing.id}` : "/api/admin/products", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data satisfies ProductInput),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : `Save failed (HTTP ${res.status})`);
      onSaved(data as Product);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const text = (key: keyof FormState, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`pf-${key}`} className={labelCls}>{label}</label>
      <input id={`pf-${key}`} className={field} value={form[key] as string} onChange={set(key)} {...props} />
    </div>
  );
  // Lists read best in mono, one item per line; prose (the descriptions) does not.
  const area = (key: keyof FormState, label: string, hint?: string, rows = 4, prose = false) => (
    <div>
      <label htmlFor={`pf-${key}`} className={labelCls}>{label}</label>
      <textarea id={`pf-${key}`} className={`${field} resize-y ${prose ? "" : "font-mono text-xs"}`} rows={rows} value={form[key] as string} onChange={set(key)} placeholder={hint} />
    </div>
  );

  return (
    <Panel title={editing ? `Edit — ${editing.title}` : "New product"}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {text("title", "Title *", { required: true, maxLength: 200 })}
          {text("slug", "Slug * (URL: /shop/<slug>)", { required: true, maxLength: 80, placeholder: "enterprise-wms" })}
          <div>
            <label htmlFor="pf-category" className={labelCls}>Category</label>
            <select id="pf-category" className={field} value={form.category} onChange={set("category")}>
              {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="pf-status" className={labelCls}>Status (active = on sale)</label>
            <select id="pf-status" className={field} value={form.status} onChange={set("status")}>
              {PRODUCT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          {text("price", "Price (whole baht) *", { inputMode: "numeric", required: true, placeholder: "39900" })}
          <label className="flex items-center gap-2.5 self-end pb-2 text-sm" style={{ color: "var(--text-2)" }}>
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            Featured (listed first in the shop)
          </label>
        </div>

        {area("shortDescription", "Short description (card, max 300)", undefined, 2, true)}
        {area("longDescription", "Long description (product page)", undefined, 5, true)}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {text("thumbnail", "Thumbnail", { placeholder: "/images/showcase/wms.png or https://…" })}
          {text("demoUrl", "Live demo URL", { placeholder: "https://…" })}
        </div>
        {area("images", "Screenshots — one per line", "/images/showcase/wms-1.png\nhttps://example.com/shot.png")}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {area("techStack", "Tech stack — one per line", "Next.js\nPostgreSQL", 6)}
          {area("features", "Features — one per line", undefined, 6)}
          {area("deliverables", "Deliverables — one per line", undefined, 6)}
        </div>
        {area("demoLogin", "Demo logins — role | email | password per line (shown publicly)", "Admin | admin@demo.com | admin123", 3)}

        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className={primary}>
            {saving ? "Saving…" : editing ? "Save changes" : "Add product"}
          </button>
          <button type="button" onClick={onCancel} className={ghost}>Cancel</button>
          {editing && form.slug !== editing.slug && (
            <p className="text-xs" style={{ color: "var(--text-3)" }}>
              Changing the slug breaks links to /shop/{editing.slug}.
            </p>
          )}
        </div>
      </form>
    </Panel>
  );
}

export default function AdminProductsPage() {
  const reduce = useReducedMotion();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  // null: no form open; "new": adding; a product: editing it.
  const [editing, setEditing] = useState<Product | "new" | null>(null);

  useEffect(() => {
    fetch("/api/admin/products")
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        setProducts(await r.json());
      })
      .catch((err) => setLoadError(`Could not load products (${err instanceof Error ? err.message : "network error"}).`))
      .finally(() => setLoading(false));
  }, []);

  const saved = (p: Product) => {
    setProducts((prev) => (prev.some((x) => x.id === p.id) ? prev.map((x) => (x.id === p.id ? p : x)) : [p, ...prev]));
    setEditing(null);
  };

  const onSale = products.filter((p) => p.status === "active").length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="02 — Catalogue"
        title="Products"
        description={
          <>
            <span className="font-mono" style={{ color: "var(--text-2)" }}>{onSale}</span> on sale ·{" "}
            <span className="font-mono" style={{ color: "var(--text-2)" }}>{products.length}</span> in total
          </>
        }
        actions={
          editing === null && (
            <button type="button" onClick={() => setEditing("new")} className={primary}>
              <FaPlus size={11} aria-hidden="true" /> New product
            </button>
          )
        }
      />

      {editing !== null && (
        <ProductForm
          key={editing === "new" ? "new" : editing.id}
          editing={editing === "new" ? null : editing}
          onSaved={saved}
          onCancel={() => setEditing(null)}
        />
      )}

      {loadError && <p role="alert" className="text-sm text-red-300">{loadError}</p>}

      {loading ? (
        <LoadingRegion label="Loading products">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-44 rounded-[20px]" />
            ))}
          </div>
        </LoadingRegion>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {products.map((product, i) => (
            <motion.li
              key={product.id}
              className="flex flex-col rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 transition-colors hover:border-[var(--border-mid)]"
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: Math.min(i, 8) * 0.04 }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="eyebrow">{product.category}</span>
                    <StatusPill status={product.status} />
                    {product.featured && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-bg)] px-2.5 py-0.5 text-xs text-[var(--accent-3)]">
                        <FaStar size={8} aria-hidden="true" /> Featured
                      </span>
                    )}
                  </div>
                  <h2 className="mt-3 text-lg font-medium leading-snug" style={{ color: "var(--text-1)" }}>
                    {product.title}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-sm leading-relaxed" style={{ color: "var(--text-3)" }}>
                    {product.shortDescription}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-lg tabular-nums" style={{ color: "var(--text-1)" }}>
                    ฿{product.price.toLocaleString()}
                  </p>
                  <div className="mt-1.5 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(product);
                        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
                      }}
                      className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-3)] transition-colors hover:text-[var(--text-1)]"
                    >
                      <FaPen size={8} aria-hidden="true" /> Edit
                      <span className="sr-only">{product.title}</span>
                    </button>
                    {product.status === "active" && (
                      <Link
                        href={`/shop/${product.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-3)] transition-colors hover:text-[var(--text-1)]"
                      >
                        View <FaExternalLinkAlt size={8} aria-hidden="true" />
                        <span className="sr-only">{product.title} (opens in a new tab)</span>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap gap-1.5 pt-5">
                {product.techStack.slice(0, 4).map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-[var(--border)] px-2.5 py-0.5 font-mono text-2xs"
                    style={{ color: "var(--text-3)" }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
