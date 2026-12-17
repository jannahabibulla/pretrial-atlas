import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The site reads its sourced data from data/*.json at request time; make sure the host ships those files.
  outputFileTracingIncludes: {
    "/**": ["./data/*.json"],
  },
  cacheComponents: true,
  partialPrefetching: true,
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
