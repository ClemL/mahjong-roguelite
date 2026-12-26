import { RoomError } from "@/game/room";
import { answer, bearer } from "@/server/http";
import { readProgress, validProfile } from "@/server/progress";

export const dynamic = "force-dynamic";
// Sealed handles need node:crypto.
export const runtime = "nodejs";

/** What a phone's player has done in every run so far. The profile is the phone's own secret, so it comes as one. */
export async function GET(request: Request) {
  return answer(() => {
    const profile = validProfile(bearer(request));
    if (!profile) throw new RoomError("No such player", 400);
    return readProgress(profile);
  });
}
