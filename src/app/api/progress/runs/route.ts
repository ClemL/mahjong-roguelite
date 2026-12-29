import { RoomError } from "@/game/room";
import { answer, bearer } from "@/server/http";
import { readHistory, validProfile } from "@/server/progress";

export const dynamic = "force-dynamic";
// Sealed handles need node:crypto.
export const runtime = "nodejs";

/** Every run a phone's player has on record. Asked for as their progress is, with the phone's own secret. */
export async function GET(request: Request) {
  return answer(() => {
    const profile = validProfile(bearer(request));
    if (!profile) throw new RoomError("No such player", 400);
    return readHistory(profile);
  });
}
