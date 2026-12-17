import type { NextConfig } from "next";

// PAGES=1 builds the GitHub Pages site: plain files under /pretrial-atlas, with no server.
const pages = process.env.PAGES === "1";

const nextConfig: NextConfig = {
  ...(pages && {
    output: "export",
    basePath: "/pretrial-atlas",
    trailingSlash: true,
    images: { unoptimized: true },
    // Server-only routes are removed before this build; types are checked in the normal build.
    typescript: { ignoreBuildErrors: true },
  }),
  // The site reads its sourced data from data/*.json at request time; make sure the host ships those files.
  outputFileTracingIncludes: {
    "/**": ["./data/*.json"],
  },
  // Not supported with static export, so off for the GitHub Pages build.
  cacheComponents: !pages,
  partialPrefetching: !pages,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
