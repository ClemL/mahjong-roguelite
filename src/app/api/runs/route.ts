import { answer, body } from "@/server/http";
import { progressIsKept } from "@/server/progress";
import { enforceLimit } from "@/server/ratelimit";
import { createTable, storeMode } from "@/server/runs";
import { secretConfigured } from "@/server/seal";

export const dynamic = "force-dynamic";
// Sealed handles need node:crypto.
export const runtime = "nodejs";
// A new start-redis database can take a while to answer.
export const maxDuration = 60;

/** A tablet sets up a table, with a database of its own. */
export async function POST(request: Request) {
  return answer(async () => {
    await enforceLimit("create", request);
    return createTable({ look: (await body(request)).look });
  });
}

/**
 * Self-diagnosis: which deployment is answering and what it is set up with,
 * since a stale build and a missing variable look the same from a browser. It
 * says whether each thing is configured, and never its value.
 */
export async function GET() {
  return answer(async () => ({
    store: storeMode(),
    progressKept: progressIsKept(),
    tableSecret: secretConfigured(),
    deployment: {
      environment: process.env.VERCEL_ENV ?? "self-hosted",
      commit: (process.env.VERCEL_GIT_COMMIT_SHA ?? "unknown").slice(0, 7),
      branch: process.env.VERCEL_GIT_COMMIT_REF ?? "unknown",
    },
  }));
}
