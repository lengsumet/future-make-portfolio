"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FaExternalLinkAlt, FaPen, FaPlus, FaSearch, FaStar, FaRegStar, FaBoxOpen } from "react-icons/fa";
import type { Product } from "@/types/shop";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { PageHeader, Panel, Segmented, StatusPill } from "@/components/admin/AdminKit";
import { isRemoteImage } from "@/lib/products/schema";
import { ProductEditor } from "@/components/admin/products/ProductEditor";
import { asInput, saveProduct } from "@/components/admin/products/form";

type Filter = "all" | Product["status"];

const field =
  "w-full rounded-full border border-[var(--border-strong-visible)] bg-[var(--surface-2)] py-2 pl-9 pr-4 text-sm text-[var(--text-1)] placeholder:text-[var(--text-4)] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40";
const chip =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full! border border-[var(--border-mid)] px-3 py-1 text-xs text-[var(--text-2)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-bg)] hover:text-[var(--text-1)] disabled:opacity-50";

/** The one-click status change each status offers. */
const NEXT_STATUS: Record<Product["status"], { to: Product["status"]; label: string }> = {
  active: { to: "archived", label: "Archive" },
  draft: { to: "active", label: "Publish" },
  archived: { to: "active", label: "Restore" },
};

function Thumbnail({ p }: { p: Product }) {
  const src = p.thumbnail ?? p.images[0] ?? null;
  return (
    <div className="relative aspect-[16/10] w-24 shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-2)] sm:w-28">
      {src ? (
        <Image src={src} alt="" fill unoptimized={isRemoteImage(src)} sizes="112px" className="object-cover object-top" />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-[var(--text-4)]">
          <FaBoxOpen size={16} aria-hidden="true" />
        </span>
      )}
    </div>
  );
}

export default function AdminProductsPage() {
  const reduce = useReducedMotion();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  // null: closed; "new": adding; a product: editing it.
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);

  useEffect(() => {
    fetch("/api/admin/products")
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        setProducts(await r.json());
      })
      .catch((err) => setLoadError(`Could not load products (${err instanceof Error ? err.message : "network error"}).`))
      .finally(() => setLoading(false));
  }, []);

  const counts = useMemo(
    () => ({
      all: products.length,
      active: products.filter((p) => p.status === "active").length,
      draft: products.filter((p) => p.status === "draft").length,
      archived: products.filter((p) => p.status === "archived").length,
    }),
    [products],
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(
      (p) => (filter === "all" || p.status === filter) && (!q || p.title.toLowerCase().includes(q) || p.slug.includes(q) || p.category.includes(q)),
    );
  }, [products, filter, query]);

  const replace = (p: Product) =>
    setProducts((prev) => (prev.some((x) => x.id === p.id) ? prev.map((x) => (x.id === p.id ? p : x)) : [p, ...prev]));

  /** One-click change (status or featured): the whole product goes back through the same API and schema. */
  const quick = async (p: Product, patch: Partial<Pick<Product, "status" | "featured">>) => {
    setBusy(p.id);
    setRowError(null);
    try {
      replace(await saveProduct(p.id, asInput(p, patch)));
    } catch (err) {
      setRowError({ id: p.id, message: err instanceof Error ? err.message : "Save failed" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="02 — Catalogue"
        title="Products"
        description={
          <>
            <span className="font-mono" style={{ color: "var(--text-2)" }}>{counts.active}</span> on sale
            {counts.draft > 0 && <> · <span className="font-mono" style={{ color: "var(--text-2)" }}>{counts.draft}</span> draft</>}
            {counts.archived > 0 && <> · <span className="font-mono" style={{ color: "var(--text-2)" }}>{counts.archived}</span> archived</>}
          </>
        }
        actions={
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--text-1)] px-4 py-2 text-sm font-medium text-[var(--background)] transition-opacity hover:opacity-90"
          >
            <FaPlus size={11} aria-hidden="true" /> New product
          </button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented<Filter>
          label="Filter products by status"
          value={filter}
          onChange={setFilter}
          options={(["all", "active", "draft", "archived"] as const).map((f) => ({
            value: f,
            label: (
              <>
                {f} <span className="ml-1 font-mono text-2xs" style={{ color: "var(--text-4)" }}>{counts[f]}</span>
              </>
            ),
          }))}
        />
        <div className="relative w-full sm:w-72">
          <FaSearch size={11} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-4)]" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search title, slug or category"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={field}
          />
        </div>
      </div>

      {loadError && <p role="alert" className="text-sm text-red-300">{loadError}</p>}

      <Panel bodyClassName="p-0">
        {loading ? (
          <LoadingRegion label="Loading products">
            <div className="divide-y divide-[var(--border)]">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-4">
                  <Skeleton className="aspect-[16/10] w-28 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          </LoadingRegion>
        ) : shown.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm" style={{ color: "var(--text-2)" }}>
              {products.length === 0 ? "No products yet." : "Nothing matches."}
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--text-3)" }}>
              {products.length === 0 ? "Add the first one with New product." : "Try another filter or search."}
            </p>
          </div>
        ) : (
          <ul>
            {shown.map((p, i) => {
              const next = NEXT_STATUS[p.status];
              return (
                <motion.li
                  key={p.id}
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: p.status === "archived" ? 0.6 : 1, y: 0 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: Math.min(i, 8) * 0.03 }}
                  className="border-t border-[var(--border)] first:border-t-0"
                >
                  <div className="flex flex-col gap-4 px-5 py-4 transition-colors hover:bg-white/[0.02] sm:flex-row sm:items-center">
                    {/* The product itself opens the editor. Its name is the product's own text, so
                        it is not announced the same as the "Edit …" button beside it. */}
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      className="flex min-w-0 flex-1 items-center gap-4 rounded-lg text-left"
                    >
                      <Thumbnail p={p} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-medium" style={{ color: "var(--text-1)" }}>{p.title}</span>
                          {p.featured && <FaStar size={10} className="shrink-0 text-[var(--accent-3)]" aria-label="Featured" />}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: "var(--text-3)" }}>
                          <span className="font-mono">/{p.slug}</span>
                          <span className="eyebrow">{p.category}</span>
                        </div>
                      </div>
                    </button>

                    {/* Two groups: what it is (price, status) and what to do. On a phone they sit on
                        one line each instead of wrapping button by button. */}
                    <div className="flex flex-wrap items-center justify-between gap-3 sm:shrink-0 sm:flex-nowrap sm:justify-end sm:gap-5">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm tabular-nums sm:w-24 sm:text-right" style={{ color: "var(--text-1)" }}>
                          ฿{p.price.toLocaleString()}
                        </span>
                        <span className="sm:w-20"><StatusPill status={p.status} /></span>
                      </div>
                      <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => quick(p, { featured: !p.featured })}
                        disabled={busy === p.id}
                        aria-pressed={p.featured}
                        aria-label={p.featured ? `Unfeature ${p.title}` : `Feature ${p.title}`}
                        title={p.featured ? "Featured — click to unfeature" : "Feature in the shop"}
                        className={`${chip} px-2.5!`}
                      >
                        {p.featured ? <FaStar size={11} className="text-[var(--accent-3)]" /> : <FaRegStar size={11} />}
                      </button>
                      <button type="button" onClick={() => quick(p, { status: next.to })} disabled={busy === p.id} className={chip}>
                        {busy === p.id ? "Saving…" : next.label}
                        <span className="sr-only"> {p.title}</span>
                      </button>
                      <button type="button" onClick={() => setEditing(p)} className={chip}>
                        <FaPen size={9} aria-hidden="true" /> Edit
                        <span className="sr-only"> {p.title}</span>
                      </button>
                      {p.status === "active" && (
                        <a href={`/shop/${p.slug}`} target="_blank" rel="noopener noreferrer" className={chip} aria-label={`View ${p.title} in the shop (opens in a new tab)`}>
                          <FaExternalLinkAlt size={9} aria-hidden="true" />
                        </a>
                      )}
                      </div>
                    </div>
                  </div>
                  {rowError?.id === p.id && (
                    <p role="alert" className="px-5 pb-3 text-xs text-red-300">{rowError.message}</p>
                  )}
                </motion.li>
              );
            })}
          </ul>
        )}
      </Panel>

      <AnimatePresence>
        {editing !== null && (
          <ProductEditor
            key={editing === "new" ? "new" : editing.id}
            editing={editing === "new" ? null : editing}
            onSaved={(p) => {
              replace(p);
              setEditing(null);
            }}
            onClose={() => setEditing(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
