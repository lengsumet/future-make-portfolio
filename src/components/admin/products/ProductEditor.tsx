"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { FaTimes, FaStar, FaExternalLinkAlt } from "react-icons/fa";
import type { Product } from "@/types/shop";
import { ProductCard } from "@/components/shop/ProductCard";
import { PRODUCT_CATEGORIES, PRODUCT_STATUSES, firstIssue, productInputSchema } from "@/lib/products/schema";
import { EMPTY_FORM, fromProduct, lines, saveProduct, slugify, toInput, type FormState } from "./form";

/**
 * The product editor: a drawer from the right, in sections, with the shop
 * card previewed live from what is typed. Escape or the backdrop closes it;
 * unsaved changes ask first. Focus moves in on open, stays inside, and goes
 * back to whatever opened it.
 */

const field =
  "w-full rounded-xl border border-[var(--border-strong-visible)] bg-[var(--surface-2)] px-3.5 py-2 text-sm text-[var(--text-1)] placeholder:text-[var(--text-4)] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40";
const labelCls = "mb-1.5 block font-mono text-2xs uppercase tracking-[0.12em] text-[var(--text-3)]";
const hintCls = "mt-1.5 text-xs text-[var(--text-4)]";
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

const STATUS_HELP: Record<string, string> = {
  active: "On sale: listed in the shop and on the home page.",
  draft: "Hidden while you work on it.",
  archived: "Off sale. Past orders still point to it; set Active to sell it again.",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border-t border-[var(--border)] px-6 py-6 first:border-t-0">
      <h3 className="eyebrow">{title}</h3>
      {children}
    </section>
  );
}

/** A thumbnail of one image reference, or a note when it can't be shown yet. */
function Thumb({ src, label }: { src: string; label: string }) {
  const ok = /^\/[^/]/.test(src) || /^https:\/\/[^/\s]+/.test(src);
  return (
    <figure className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
      <div className="relative aspect-[16/10]">
        {ok ? (
          // unoptimized: a preview of whatever was typed, so no host allowlist applies.
          <Image src={src} alt={label} fill unoptimized sizes="200px" className="object-cover object-top" />
        ) : (
          <span className="absolute inset-0 grid place-items-center px-2 text-center text-2xs text-red-300">Not a /path or https URL</span>
        )}
      </div>
      <figcaption className="truncate px-2 py-1 font-mono text-2xs" style={{ color: "var(--text-3)" }} title={src}>
        {label}
      </figcaption>
    </figure>
  );
}

export function ProductEditor({
  editing,
  onSaved,
  onClose,
}: {
  /** null: a new product. */
  editing: Product | null;
  onSaved: (p: Product) => void;
  onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const initial = useMemo(() => (editing ? fromProduct(editing) : EMPTY_FORM), [editing]);
  const [form, setForm] = useState<FormState>(initial);
  // A new product's slug follows its title until the admin types a slug.
  const [slugTouched, setSlugTouched] = useState(!!editing);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const parsed = productInputSchema.safeParse(toInput(form));

  const requestClose = () => {
    if (dirty && !window.confirm("Discard your unsaved changes?")) return;
    onClose();
  };
  const closeRef = useRef(requestClose);
  useEffect(() => {
    closeRef.current = requestClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.querySelector<HTMLElement>("input")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value, ...(key === "title" && !slugTouched ? { slug: slugify(value) } : {}) }));
    if (key === "slug") setSlugTouched(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    setError("");
    setSaving(true);
    try {
      onSaved(await saveProduct(editing?.id ?? null, parsed.data));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const text = (key: keyof FormState, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <div>
      <label htmlFor={`pf-${key}`} className={labelCls}>{label}</label>
      <input id={`pf-${key}`} className={field} value={form[key] as string} onChange={set(key)} {...props} />
      {hint && <p className={hintCls}>{hint}</p>}
    </div>
  );
  // Lists read best in mono, one item per line; prose (the descriptions) does not.
  const area = (key: keyof FormState, label: string, opts: { hint?: string; placeholder?: string; rows?: number; prose?: boolean; max?: number } = {}) => {
    const value = form[key] as string;
    return (
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={`pf-${key}`} className={labelCls}>{label}</label>
          {opts.max ? (
            <span className={`font-mono text-2xs ${value.length > opts.max ? "text-red-300" : "text-[var(--text-4)]"}`}>
              {value.length}/{opts.max}
            </span>
          ) : !opts.prose ? (
            <span className="font-mono text-2xs text-[var(--text-4)]">{lines(value).length} items</span>
          ) : null}
        </div>
        <textarea
          id={`pf-${key}`}
          className={`${field} resize-y ${opts.prose ? "" : "font-mono text-xs"}`}
          rows={opts.rows ?? 4}
          value={value}
          onChange={set(key)}
          placeholder={opts.placeholder}
        />
        {opts.hint && <p className={hintCls}>{opts.hint}</p>}
      </div>
    );
  };

  const images = lines(form.images);
  const preview = parsed.success ? { ...parsed.data, id: editing?.id ?? "preview", currency: "THB" } : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <motion.button
        type="button"
        tabIndex={-1}
        aria-label="Close editor"
        onClick={requestClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/60 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pe-title"
        className="relative flex h-full w-full max-w-2xl flex-col border-l border-[var(--border-mid)] bg-[var(--background)] shadow-[0_0_120px_-20px_rgba(0,0,0,0.9)]"
        initial={reduce ? { opacity: 0 } : { x: 48, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <header className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-6 py-5">
          <div className="min-w-0">
            <p className="eyebrow">{editing ? "Edit product" : "New product"}</p>
            <h2 id="pe-title" className="mt-1.5 truncate text-xl font-medium" style={{ color: "var(--text-1)" }}>
              {form.title.trim() || "Untitled product"}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {editing && editing.status === "active" && (
              <a
                href={`/shop/${editing.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-mid)] px-3 py-1.5 text-xs text-[var(--text-2)] transition-colors hover:text-[var(--text-1)]"
              >
                View <FaExternalLinkAlt size={8} aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
            <button
              type="button"
              onClick={requestClose}
              aria-label="Close editor"
              className="rounded-full border border-[var(--border-mid)] p-2.5 text-[var(--text-3)] transition-colors hover:bg-white/[0.06] hover:text-[var(--text-1)]"
            >
              <FaTimes size={12} />
            </button>
          </div>
        </header>

        <form id="product-form" onSubmit={submit} noValidate className="flex-1 overflow-y-auto">
          <Section title="Basics">
            {text("title", "Title *", { required: true, maxLength: 200 })}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {text("slug", "Slug *", { required: true, maxLength: 80, placeholder: "enterprise-wms" }, `URL: /shop/${form.slug || "<slug>"}`)}
              <div>
                <label htmlFor="pf-category" className={labelCls}>Category</label>
                <select id="pf-category" className={field} value={form.category} onChange={set("category")}>
                  {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            {editing && form.slug !== editing.slug && (
              <p className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] px-3.5 py-2 text-xs text-[var(--accent-fg)]">
                Changing the slug breaks existing links to /shop/{editing.slug}.
              </p>
            )}
          </Section>

          <Section title="Price & visibility">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pf-price" className={labelCls}>Price *</label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[var(--text-3)]">฿</span>
                  <input id="pf-price" className={`${field} pl-7 font-mono tabular-nums`} inputMode="numeric" required placeholder="39900" value={form.price} onChange={set("price")} />
                </div>
                <p className={hintCls}>Whole baht.</p>
              </div>
              <div>
                <label htmlFor="pf-status" className={labelCls}>Status</label>
                <select id="pf-status" className={field} value={form.status} onChange={set("status")}>
                  {PRODUCT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <p className={hintCls}>{STATUS_HELP[form.status]}</p>
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm" style={{ color: "var(--text-2)" }}>
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <FaStar size={11} className="text-[var(--accent-3)]" aria-hidden="true" />
              Featured — listed first in the shop
            </label>
          </Section>

          <Section title="Descriptions">
            {area("shortDescription", "Short description", { rows: 2, prose: true, max: 300, hint: "Shown on the shop card." })}
            {area("longDescription", "Long description", { rows: 6, prose: true, max: 5000, hint: "Shown at the top of the product page." })}
          </Section>

          <Section title="Images">
            {text("thumbnail", "Card image", { placeholder: "/images/showcase/wms.png or https://…" }, "Empty: the first screenshot is used.")}
            {area("images", "Screenshots — one per line", { rows: 3, placeholder: "/images/showcase/wms-1.png\nhttps://example.com/shot.png" })}
            {(form.thumbnail.trim() || images.length > 0) && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {form.thumbnail.trim() && <Thumb src={form.thumbnail.trim()} label="Card image" />}
                {images.map((src, i) => <Thumb key={`${src}-${i}`} src={src} label={`Screenshot ${i + 1}`} />)}
              </div>
            )}
          </Section>

          <Section title="What's included">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {area("techStack", "Tech stack", { rows: 6, placeholder: "Next.js\nPostgreSQL" })}
              {area("features", "Features", { rows: 6 })}
              {area("deliverables", "Deliverables", { rows: 6 })}
            </div>
          </Section>

          <Section title="Live demo">
            {text("demoUrl", "Demo URL", { placeholder: "https://…" })}
            {area("demoLogin", "Demo logins — role | email | password", {
              rows: 3,
              placeholder: "Admin | admin@demo.com | admin123",
              hint: "Shown publicly on the product page, so use demo accounts only.",
            })}
          </Section>

          <Section title="Shop card preview">
            {preview ? (
              // inert: a picture of the card, not a way to leave the editor through its links.
              <div className="max-w-sm" inert>
                <ProductCard product={preview} />
              </div>
            ) : (
              <p className="text-sm" style={{ color: "var(--text-3)" }}>
                The preview appears once the form is valid — {parsed.success ? "" : firstIssue(parsed.error)}
              </p>
            )}
          </Section>
        </form>

        <footer className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-6 py-4">
          <button
            type="submit"
            form="product-form"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--text-1)] px-5 py-2 text-sm font-medium text-[var(--background)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Saving…" : editing ? "Save changes" : "Add product"}
          </button>
          <button
            type="button"
            onClick={requestClose}
            className="rounded-full border border-[var(--border-mid)] px-5 py-2 text-sm text-[var(--text-2)] transition-colors hover:bg-white/[0.04] hover:text-[var(--text-1)]"
          >
            Cancel
          </button>
          {error ? (
            <p role="alert" className="min-w-0 flex-1 text-sm text-red-300">{error}</p>
          ) : dirty ? (
            <p className="text-xs" style={{ color: "var(--text-4)" }}>Unsaved changes</p>
          ) : null}
        </footer>
      </motion.div>
    </div>
  );
}
