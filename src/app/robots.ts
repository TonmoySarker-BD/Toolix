import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://tool.tonmoy.app";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/_next/static/", "/llms.txt", "/llms-full.txt"],
        disallow: ["/api/", "/admin"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
