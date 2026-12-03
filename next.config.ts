import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg", "bcryptjs"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
