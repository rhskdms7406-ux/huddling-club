import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 기획 문서 사이트(public/docs/index.html)를 /docs 주소로 연다.
  async rewrites() {
    return [{ source: "/docs", destination: "/docs/index.html" }];
  },
};

export default nextConfig;
