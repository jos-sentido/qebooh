import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @qebooh/ui se consume como código fuente, así que Next lo transpila.
  transpilePackages: ["@qebooh/ui"],
};

export default nextConfig;
