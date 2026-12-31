import type { MetadataRoute } from "next";

const SITE_URL = "https://ghanadchi.com";

/**
 * Crawl policy only; robots.txt is not an access-control mechanism.
 * Private routes must be protected by authentication/authorization.
 * Avoid broad disallow rules for public URL prefixes that may contain
 * useful pages (for example /seller/register).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/buyer",
          "/seller/dashboard",
          "/seller/orders",
          "/seller/products/manage",
          "/login",
          "/register",
          "/forgot-password",
          "/reset-password",
          "/verify-otp",
          "/mfa",
          "/select-workspace",
          "/access-denied",
          "/session-expired",
          "/suspended",
          "/cart",
          "/checkout",
          "/order-confirmation",
          "/search",
          "/advanced-search",
          "/compare",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
