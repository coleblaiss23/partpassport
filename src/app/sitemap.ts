import type { MetadataRoute } from "next";
const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
export default function sitemap(): MetadataRoute.Sitemap {
 return ["", "/about", "/check", "/pricing", "/request-access", "/sample-report", "/tutorials", "/terms", "/privacy"].map((p) => ({ url: `${base}${p}` }));
}
