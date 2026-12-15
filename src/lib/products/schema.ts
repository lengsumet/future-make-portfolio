import { z } from "zod";

/**
 * The one definition of a catalogue product as the admin writes it. The admin
 * form checks against it before sending and the API parses every write with it,
 * so the database only ever holds what this allows. Client-safe: zod only.
 */

export const PRODUCT_CATEGORIES = ["template", "service", "saas", "api", "fullstack"] as const;
export const PRODUCT_STATUSES = ["active", "draft", "archived"] as const;

export const MAX_PRICE = 10_000_000;

/**
 * An image is either a file under public/ ("/images/…") or an https URL.
 * Remote ones render unoptimized (see isRemoteImage), so any host works
 * without opening the image optimizer to every host on the internet.
 */
const imageRef = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^\/[^/]/.test(v) || /^https:\/\/[^/\s]+/.test(v), "Use a /path under public/ or an https:// URL");

const httpsUrl = z.string().trim().max(500).refine((v) => /^https:\/\/[^/\s]+/.test(v), "Use an https:// URL");

const list = (maxItems: number, maxLength: number) =>
  z.array(z.string().trim().min(1).max(maxLength)).max(maxItems);

export const demoLoginSchema = z
  .array(
    z.object({
      role: z.string().trim().min(1).max(40),
      email: z.string().trim().min(1).max(160),
      password: z.string().trim().min(1).max(80),
    }),
  )
  .max(10);

export const productInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, digits and single dashes only"),
  title: z.string().trim().min(2).max(200),
  category: z.enum(PRODUCT_CATEGORIES),
  shortDescription: z.string().trim().max(300),
  longDescription: z.string().trim().max(5000),
  /** Whole baht. */
  price: z.number().int("Whole baht only").min(0).max(MAX_PRICE),
  thumbnail: imageRef.nullable(),
  images: z.array(imageRef).max(12),
  demoUrl: httpsUrl.nullable(),
  demoLogin: demoLoginSchema,
  techStack: list(20, 60),
  features: list(30, 300),
  deliverables: list(30, 300),
  status: z.enum(PRODUCT_STATUSES),
  featured: z.boolean(),
});

export type ProductInput = z.infer<typeof productInputSchema>;

export function isRemoteImage(src: string): boolean {
  return src.startsWith("https://");
}

/** "field: message" for the first problem — what a form can show in one line. */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid request";
  return issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message;
}
