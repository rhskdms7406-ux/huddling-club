import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tailwind CSS (node_modules/next/dist/docs/app/getting-started/css.md)
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },
  // 기획 문서 사이트(public/docs/index.html)를 /docs 주소로 연다.
  async rewrites() {
    return [{ source: "/docs", destination: "/docs/index.html" }];
  },
};

export default nextConfig;
