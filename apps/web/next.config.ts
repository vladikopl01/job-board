import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const nextConfig = {
  experimental: {
    agentUpgrade: "security",
  },
  transpilePackages: ["@job-board/ai-codex", "@job-board/db", "@job-board/job-boards"],
  serverExternalPackages: ["better-sqlite3", "pdfjs-dist"],
  outputFileTracingIncludes: {
    "/flags/\\[code\\]": ["./node_modules/flag-icons/flags/4x3/*.svg"],
  },
  turbopack: {
    root: fileURLToPath(new URL("../..", import.meta.url)),
  },
} satisfies NextConfig;

export default nextConfig;
