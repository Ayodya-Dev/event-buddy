import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: site.url, lastModified: new Date(), priority: 1 },
    { url: `${site.url}/apply`, lastModified: new Date(), priority: 0.9 },
    { url: `${site.url}/track`, lastModified: new Date(), priority: 0.7 },
  ];
}
