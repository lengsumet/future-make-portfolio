import { db } from "@/lib/db";
import Hero, { type ProofStat } from "@/components/home/Hero";
import RequestPath from "@/components/home/RequestPath";
import WorkIndex, { type WorkItem } from "@/components/home/WorkIndex";
import ProofGrid from "@/components/home/ProofGrid";
import ContactBand from "@/components/home/ContactBand";
import { siteConfig } from "@/config/siteConfig";
import { yearsSinceFirstRole } from "@/lib/experience";
import aboutData from "../../public/data/about.json";

/**
 * "Enterprise WMS (Warehouse Management System)" reads better on an index
 * as a large "WMS" with its expansion beside it.
 */
function splitTitle(title: string): { name: string; expansion: string | null } {
  const match = title.match(/^(?:Enterprise\s+)?(.+?)\s*\((.+)\)\s*(?:System)?$/);
  if (match) return { name: match[1].trim(), expansion: match[2].trim() };
  return { name: title, expansion: null };
}

/**
 * The work, read from the catalogue the shop sells from, so the front page
 * cannot advertise something the shop does not carry. The enterprise systems
 * lead, then the shop and the template. The page renders statically; an admin
 * edit refreshes it (revalidateCatalogue in lib/products/db).
 */
async function loadWork(): Promise<{ work: WorkItem[]; systems: number }> {
  const products = await db.product.findMany({
    where: { status: "active" },
    orderBy: { createdAt: "asc" },
    select: { slug: true, title: true, category: true, shortDescription: true, techStack: true, images: true, demoUrl: true },
  });
  const order = (p: (typeof products)[number]) => (p.category === "template" ? 2 : p.slug.startsWith("ecommerce") ? 1 : 0);
  // "Production systems" counts full systems only: a template, service or
  // other product the admin adds must not inflate the hero stat.
  const systems = products.filter((p) => p.category === "fullstack").length;
  const work = products
    .sort((a, b) => order(a) - order(b))
    .map((p) => {
      const { name, expansion } = splitTitle(p.title);
      return {
        slug: p.slug,
        name,
        expansion,
        description: p.shortDescription ?? "",
        tags: p.techStack.slice(0, 3),
        image: p.images[0] ?? null,
        liveUrl: p.demoUrl,
      };
    });
  return { work, systems };
}

export default async function Home() {
  const { work, systems } = await loadWork();
  const proof: ProofStat[] = [
    { value: String(systems).padStart(2, "0"), label: "Production systems" },
    { value: siteConfig.proof.automatedTests.toLocaleString("en-US"), label: "Automated tests" },
    { value: "10", label: "Live deployments" },
    { value: `${yearsSinceFirstRole(aboutData.experience)}+`, label: "Years shipping" },
  ];

  return (
    <div style={{ background: "var(--background)" }}>
      <Hero proof={proof} />
      <RequestPath />
      <WorkIndex items={work} />
      <ProofGrid />
      <ContactBand />
    </div>
  );
}
