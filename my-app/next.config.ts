import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  ...(process.env.VELIN_NEXT_DIST_DIR ? { distDir: process.env.VELIN_NEXT_DIST_DIR } : {}),
  ...(process.env.VELIN_NEXT_TSCONFIG ? { typescript: { tsconfigPath: process.env.VELIN_NEXT_TSCONFIG } } : {}),
};

export default nextConfig;
