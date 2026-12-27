import { randomBytes } from "node:crypto";
import type { NextConfig } from "next";
import pkg from "./package.json";

/**
 * Next evaluates this config once per compilation — server and client, a few
 * seconds apart — so calling `new Date()` inline produced two timestamps. The
 * footer prints them to the minute, so a build that straddled a minute
 * boundary hydrated the client's string against the server's and failed.
 * Pinned on the first evaluation and reused by the second.
 */
const BUILD_TIME = (process.env.NEXT_PUBLIC_BUILD_TIME ??= new Date().toISOString());

/**
 * The key tables' handles are sealed with when TABLE_SECRET is not set: random
 * per build, pinned for the same reason as the time, and read only by
 * `src/server/seal.ts`, which is server-only, so it never reaches a browser
 * bundle. A redeploy mints a new one, which strands any run in progress — set
 * TABLE_SECRET on the deployment to avoid that.
 */
const BUILD_SECRET = (process.env.MAHJONG_BUILD_SECRET ??= randomBytes(32).toString("base64url"));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    // Baked at build time, so the server and client render the same string.
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    NEXT_PUBLIC_BUILD_TIME: BUILD_TIME,
    MAHJONG_BUILD_SECRET: BUILD_SECRET,
  },
};

export default nextConfig;
