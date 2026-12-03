import type { MetadataRoute } from "next";

// The admin portal must never be indexed. robots.txt is not access control —
// real protection comes from the (portal) layout guard and database RLS.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
