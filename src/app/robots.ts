import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/demo";

export default function robots(): MetadataRoute.Robots {
  // Preview deployments must not compete with the real site in search
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/*/order/", "/*/account"] }, sitemap: `${siteUrl()}/sitemap.xml` };
}
