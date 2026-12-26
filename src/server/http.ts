import "server-only";

import { RoomError } from "@/game/room";
import { TransportError } from "./net-errors";
import { RedisError } from "./redis";

/**
 * The handle travels in the Authorization header rather than the URL, so it
 * stays out of request logs and browser history.
 */
export function bearer(request: Request): string | null {
  return /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? null;
}

export async function body(request: Request): Promise<Record<string, unknown>> {
  const parsed: unknown = await request.json().catch(() => null);
  return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
}

/** A command or an action out of a request's body: an object with a `type`, or a 400. */
export function typed<T extends { type: string }>(value: unknown): T {
  if (typeof value === "object" && value !== null && typeof (value as { type?: unknown }).type === "string") {
    return value as T;
  }
  throw new RoomError("Nothing was asked for", 400);
}

/** Run a route, turning what went wrong into words and a status, never into details of the database. */
export async function answer(work: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await work(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof RoomError) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof TransportError || error instanceof RedisError) {
      // An unclaimed start-redis database is deleted after three days, and then refuses its own token.
      if (error instanceof RedisError && (error.status === 401 || error.status === 404)) {
        return Response.json({ error: "This table has expired. Set up a new one on the tablet." }, { status: 410 });
      }
      return Response.json({ error: "The table’s database did not answer. Trying again." }, { status: 503 });
    }
    console.error("[runs]", error);
    return Response.json({ error: "Something went wrong on the server" }, { status: 500 });
  }
}
