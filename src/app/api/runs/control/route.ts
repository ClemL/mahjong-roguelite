import { answer, bearer, body, typed } from "@/server/http";
import { control } from "@/server/runs";

export const dynamic = "force-dynamic";
// Sealed handles need node:crypto.
export const runtime = "nodejs";

/** Something pressed on the tablet. */
export async function POST(request: Request) {
  return answer(async () => control(bearer(request), typed((await body(request)).command)));
}
