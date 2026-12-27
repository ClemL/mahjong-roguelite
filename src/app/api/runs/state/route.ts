import { answer, bearer } from "@/server/http";
import { readTable } from "@/server/runs";

export const dynamic = "force-dynamic";
// Sealed handles need node:crypto.
export const runtime = "nodejs";

/** The poll. `since` is the version the device already holds. */
export async function GET(request: Request) {
  const since = Number(new URL(request.url).searchParams.get("since") ?? NaN);
  return answer(() => readTable(bearer(request), Number.isInteger(since) ? since : undefined));
}
