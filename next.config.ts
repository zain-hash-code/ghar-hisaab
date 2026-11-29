import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "exceljs", "jszip"],
  experimental: {
    agentUpgrade: "security",
    serverActions: { bodySizeLimit: "200mb" },
  },
};

export default nextConfig;
