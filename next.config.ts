import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep pdfjs-dist unbundled so require.resolve finds the worker file
  // in the serverless Node.js runtime
  serverExternalPackages: ["pdfjs-dist"],
};

export default nextConfig;
