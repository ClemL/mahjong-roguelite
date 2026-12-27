import { answer, bearer, body } from "@/server/http";
import { enforceLimit } from "@/server/ratelimit";
import { joinTable } from "@/server/runs";

export const dynamic = "force-dynamic";
// Sealed handles need node:crypto.
export const runtime = "nodejs";

/** A phone takes the seat, with the ticket out of the tablet's QR code. */
export async function POST(request: Request) {
  return answer(async () => {
    await enforceLimit("join", request);
    return joinTable(bearer(request), await body(request));
  });
}
