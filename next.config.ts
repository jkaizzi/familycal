import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // node-ical (and its deps) break under Turbopack bundling; load from
  // node_modules at runtime instead.
  serverExternalPackages: ["node-ical"],
};

export default nextConfig;
