import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: "/aethervox",
  assetPrefix: "/aethervox",
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
};

export default nextConfig;
