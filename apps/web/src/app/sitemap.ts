import type { MetadataRoute } from "next";

const SITE_URL = "https://ghanadchi.com";

/**
 * SEO sitemap for Ghanadchi.
 *
 * Include only stable, public, useful pages that are expected to be indexable.
 * Do not add demo/mock product, brand, supplier, search, filter, account,
 * checkout, or admin URLs here. Add dynamic catalog URLs only after confirming
 * they use real production data and return indexable canonical pages.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const routes: Array<{
    path: string;
    changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
    priority: number;
  }> = [
    { path: "/", changeFrequency: "weekly", priority: 1.0 },
    { path: "/about", changeFrequency: "monthly", priority: 0.6 },
    { path: "/how-it-works", changeFrequency: "monthly", priority: 0.7 },
    { path: "/categories", changeFrequency: "weekly", priority: 0.7 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.5 },
    { path: "/faq", changeFrequency: "monthly", priority: 0.5 },
    { path: "/help", changeFrequency: "monthly", priority: 0.5 },
    { path: "/privacy", changeFrequency: "yearly", priority: 0.2 },
    { path: "/terms", changeFrequency: "yearly", priority: 0.2 },
  ];

  return routes.map(({ path, changeFrequency, priority }) => ({
    url: new URL(path, SITE_URL).toString(),
    changeFrequency,
    priority,
  }));
}
