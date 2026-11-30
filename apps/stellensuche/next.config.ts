import type { NextConfig } from "next"


const nextConfig: NextConfig = {
  basePath: "/stellensuche",
  output: "standalone",
  transpilePackages: ["@projekt/shared"],
  distDir: process.env.NEXT_TEST_BUILD === "true" ? ".next-test" : ".next",
}

export default nextConfig