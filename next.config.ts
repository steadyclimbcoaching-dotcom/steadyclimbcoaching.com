import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Admin-uploaded homepage photos live in Vercel Blob (public store) —
    // next/image refuses to optimize a remote URL unless its host is
    // explicitly allow-listed here.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
};

export default nextConfig;
