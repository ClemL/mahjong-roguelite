import { answer, bearer, body, typed } from "@/server/http";
import { act } from "@/server/runs";

export const dynamic = "force-dynamic";
// Sealed handles need node:crypto.
export const runtime = "nodejs";

/** Something the player did on their phone. */
export async function POST(request: Request) {
  return answer(async () => act(bearer(request), typed((await body(request)).action)));
}
