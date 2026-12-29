import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
// @ts-expect-error — a plain script, shared with the browser tests.
import { startMockUpstash } from "../../../scripts/mock-upstash.mjs";
import type { RunSummary } from "@/game/run";
import { UPGRADES } from "@/game/upgrades";
import { readProgress, saveRun, validProfile, readHistory } from "../progress";
import { GET as getHistory } from "@/app/api/progress/runs/route";
import { type DeviceView, act, control, createTable, joinTable, readTable } from "../runs";
import { open } from "../seal";
import { dailySeed, today } from "../daily";
import { MemoryStore, RedisStore, type TableStore } from "../store";

/**
 * The whole service against a stand-in for Upstash in front of a real
 * redis-server: provisioning, compare-and-set in Lua, and progress in the
 * regular database, over HTTP as in production.
 */
interface Mock {
  base: string;
  regular: string;
  regularToken: string;
  provisioned(): number;
  stop(): Promise<void>;
}

let mock: Mock;
const PROFILE = "0f5e1a52-7a0c-4b7e-9d3a-3f6f0c6b1a11";

beforeAll(async () => {
  mock = await startMockUpstash();
});
afterAll(async () => mock.stop());

function online(): void {
  vi.stubEnv("UPSTASH_START_REDIS_URL", `${mock.base}/start-redis`);
  vi.stubEnv("UPSTASH_REDIS_REST_URL", mock.regular);
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", mock.regularToken);
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const full = (view: unknown) => view as DeviceView;

async function seated(profile: string | null = PROFILE) {
  const table = await createTable({});
  const phone = await joinTable(table.view.ticket, { name: "Kris", profile });
  return { table: table.handle, phone: phone.handle, ticket: table.view.ticket! };
}

/** The store and id behind a handle, to look at or change what is kept. */
function behind(handle: string): { store: TableStore; id: string } {
  const h = open(handle)!;
  return { store: "m" in h.d ? new MemoryStore() : new RedisStore({ url: h.d.u, token: h.d.t }), id: h.g };
}

describe("a table", () => {
  it("gets a new database of its own each time, and none of its credentials reach a screen", async () => {
    online();
    const before = mock.provisioned();
    const { table, phone, ticket } = await seated();
    const other = await createTable({});
    expect(mock.provisioned()).toBe(before + 2);
    const mine = open(table)!.d as { u: string; t: string };
    expect(open(other.handle)!.d).not.toEqual(mine);
    await act(phone, { type: "start" });
    for (const handle of [table, phone]) {
      const wire = JSON.stringify(await readTable(handle));
      for (const secret of [mine.u, mine.t, mock.regularToken + '"', PROFILE]) expect(wire).not.toContain(secret);
    }
    expect(full(await readTable(table)).db!.source).toBe("start-redis");
    expect(full(await readTable(phone)).ticket).toBeNull();
    // The code on the tablet holds still.
    expect(full(await readTable(table)).ticket).toBe(ticket);
  });

  it("falls back to the regular database when none can be had, and says so on the tablet", async () => {
    online();
    vi.stubEnv("UPSTASH_START_REDIS_URL", `${mock.base}/not-there`);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { view } = await createTable({});
    expect(view.db!.source).toBe("env");
  });

  it("refuses to be kept in memory on a deployment", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_START_REDIS_URL", `${mock.base}/not-there`);
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(createTable({})).rejects.toMatchObject({ status: 503 });
  });
});

/** Start a run and choose the first perk it offers, for round 1 to be dealt. */
async function begin(phone: string) {
  const { run } = (await act(phone, { type: "start" }))!;
  await act(phone, { type: "charm", charm: run!.charms[0] });
  return (await act(phone, { type: "advance" }))!;
}

describe("the one phone", () => {
  it("is let in once; a second phone is refused, and the first may scan again", async () => {
    vi.stubEnv("MAHJONG_STORE", "memory");
    const { phone, ticket } = await seated();
    await expect(joinTable(ticket, { name: "Srini" })).rejects.toThrow(/already playing/);
    const again = await joinTable(ticket, { name: "Kris", current: phone });
    expect(again.handle).toBe(phone);
  });

  it("is let go when the tablet changes phones, and the next one picks the hand up", async () => {
    vi.stubEnv("MAHJONG_STORE", "memory");
    const { table, phone, ticket } = await seated();
    await begin(phone);
    const hand = full(await readTable(phone)).players[0].hand;
    await control(table, { type: "changePhone" });
    await expect(readTable(phone)).rejects.toMatchObject({ status: 403 });
    const next = await joinTable(ticket, { name: "Kris", current: phone });
    expect(next.handle).not.toBe(phone);
    expect(next.view.players[0].hand).toEqual(hand);
    await expect(act(phone, { type: "advance" })).rejects.toMatchObject({ status: 403 });
  });

  it("cannot do what only the tablet may, nor the tablet what only the phone may, nor a ticket either", async () => {
    vi.stubEnv("MAHJONG_STORE", "memory");
    const { table, phone, ticket } = await seated();
    await expect(control(phone, { type: "changePhone" })).rejects.toMatchObject({ status: 401 });
    await expect(act(table, { type: "win" })).rejects.toMatchObject({ status: 401 });
    await expect(readTable(ticket)).rejects.toMatchObject({ status: 401 });
    await expect(joinTable(phone, {})).rejects.toMatchObject({ status: 401 });
  });
});

describe("playing over the wire", () => {
  it("answers a poll that is up to date in a few bytes, and plays a move that has come due", async () => {
    online();
    const { phone, table } = await seated();
    await begin(phone);
    await control(table, { type: "speed", value: 5 });
    await control(table, { type: "skipOpening" });
    const view = full(await readTable(phone));
    expect(await readTable(phone, view.version)).toEqual({ version: view.version, unchanged: true });
    const thrown = full(await act(phone, { type: "discard", tileId: view.players[0].hand[0].id }));
    await vi.waitFor(
      async () => {
        const later = await readTable(table, thrown.version);
        expect(later.version).toBeGreaterThan(thrown.version);
      },
      { timeout: 5_000, interval: 100 },
    );
  });

  it("lets only one of two writes at once through on a version, and the other starts again", async () => {
    online();
    const { table } = await seated();
    const { store, id } = behind(table);
    const room = (await store.load(id))!;
    const next = { ...room, version: room.version + 1 };
    expect(await Promise.all([store.compareAndSet(next, room.version), store.compareAndSet(next, room.version)]).then((r) => r.filter(Boolean))).toHaveLength(1);
    // Through the service both land, one after the other.
    await Promise.all([control(table, { type: "rotate" }), control(table, { type: "speed", value: 1 })]);
    expect(full(await readTable(table)).settings).toMatchObject({ rotation: 1, speed: 1 });
  });

  it("sells from the shop to either device, once each, and only between rounds", async () => {
    vi.stubEnv("MAHJONG_STORE", "memory");
    const { table, phone } = await seated();
    await begin(phone);
    await expect(act(phone, { type: "buy", upgrade: "dots" })).rejects.toThrow(/only open between rounds/);
    const { store, id } = behind(table);
    const room = (await store.load(id))!;
    // Whichever perk was chosen, not the one that takes something off.
    room.run = { ...room.run!, charm: "reach", status: "cleared", purse: 100, offers: ["redDragon", "kong", "dots"] };
    room.state.phase = "gameOver";
    await store.compareAndSet({ ...room, version: room.version + 1 }, room.version);
    // Pressed on both at once, it is paid for once.
    const both = await Promise.allSettled([
      act(phone, { type: "buy", upgrade: "redDragon" }),
      control(table, { type: "buy", upgrade: "redDragon" }),
    ]);
    expect(both.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await control(table, { type: "buy", upgrade: "kong" });
    expect(full(await readTable(phone)).run).toMatchObject({ purse: 20, upgrades: ["redDragon", "kong"] });
    await expect(act(phone, { type: "buy", upgrade: "dots" })).rejects.toThrow(/enough chips/);
  });

  it("says when a table has gone", async () => {
    vi.stubEnv("MAHJONG_STORE", "memory");
    const { table } = await seated();
    (globalThis as { __mahjongTables?: Map<string, string> }).__mahjongTables!.clear();
    await expect(readTable(table)).rejects.toMatchObject({ status: 410 });
  });
});

describe("the player's progress", () => {
  const summary: RunSummary = {
    id: "run-1",
    startedAt: 5,
    endedAt: null,
    outcome: "playing",
    roundsCleared: 1,
    objectivesMet: 1,
    handsPlayed: 4,
    handsWon: 2,
    bestFaan: 3,
  };

  it("is kept in the regular database, each run written over itself as it goes on", async () => {
    online();
    const profile = "11111111-1111-4111-8111-111111111111";
    await saveRun(profile, summary);
    await saveRun(profile, { ...summary, roundsCleared: 2, outcome: "lost" });
    await saveRun(profile, { ...summary, id: "run-2", startedAt: 9 });
    const progress = await readProgress(profile);
    expect(progress).toMatchObject({ kept: true, totals: { runs: 2, bestRound: 2, roundsCleared: 3 } });
    expect(progress.recent.map((r) => r.id)).toEqual(["run-2", "run-1"]);
  });

  it("lists every run for the history, and only to whoever holds the id", async () => {
    online();
    const profile = "66666666-6666-4666-8666-666666666666";
    for (let i = 0; i < 12; i += 1) await saveRun(profile, { ...summary, id: `run-${i}`, startedAt: i, upgrades: ["dots"], daily: "2026-12-01" });
    const history = await readHistory(profile);
    expect(history.kept).toBe(true);
    expect(history.runs.map((r) => r.startedAt)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
    expect(history.runs[0]).toMatchObject({ upgrades: ["dots"], daily: "2026-12-01" });
    expect(JSON.stringify(history)).not.toContain(profile);
    const ask = (id?: string) => getHistory(new Request("http://x/api/progress/runs", id ? { headers: { Authorization: `Bearer ${id}` } } : {}));
    expect((await ask(profile)).status).toBe(200);
    expect((await ask()).status).toBeGreaterThanOrEqual(400);
    expect((await ask("*")).status).toBe(400);
    expect(await (await ask("77777777-7777-4777-8777-777777777777")).json()).toMatchObject({ runs: [] });
  });

  it("is saved from the start of a run, and outlives the table's own database", async () => {
    online();
    const profile = "22222222-2222-4222-8222-222222222222";
    const { phone } = await seated(profile);
    await begin(phone);
    await act(phone, { type: "giveUp" });
    const after = await readProgress(profile);
    expect(after.recent).toMatchObject([{ outcome: "abandoned", roundsCleared: 0 }]);
    // Whoever sat down is met, however soon the run was given up.
    expect(after.past.found).toMatchObject({ met: [expect.any(String), expect.any(String), expect.any(String)], bought: [] });
  });

  it("never holds the table up when it cannot be saved, and is saved with the next step", async () => {
    online();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const profile = "33333333-3333-4333-8333-333333333333";
    const { phone } = await seated(profile);
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "wrong");
    expect((await act(phone, { type: "start" }))!.progressSaved).toBe(false);
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", mock.regularToken);
    expect((await act(phone, { type: "giveUp" }))!.progressSaved).toBe(true);
    expect((await readProgress(profile)).totals.runs).toBe(1);
  });

  it("keeps what was earned, and the next run starts with what it unlocked", async () => {
    online();
    const profile = "44444444-4444-4444-8444-444444444444";
    const { table, phone } = await seated(profile);
    expect((await begin(phone)).run).toMatchObject({ purse: 0, past: { earned: [] } });
    const { store, id } = behind(table);
    const room = (await store.load(id))!;
    room.stats.kongs[0] = 1;
    await store.compareAndSet({ ...room, version: room.version + 1 }, room.version);
    // Noticed on a poll, and kept there and then: the run may never be touched again.
    const seen = full(await readTable(table));
    expect(seen.achievements).toMatchObject([{ id: "kongGong", first: true }]);
    expect((await readProgress(profile)).past.earned).toEqual(["kongGong"]);
    // It counts from the next run, not this one.
    expect(seen.run!.purse).toBe(0);
    await act(phone, { type: "giveUp" });
    const next = full(await control(table, { type: "start" }));
    expect(next.run).toMatchObject({ purse: 10, perks: { chips: 10 }, past: { earned: ["kongGong"] } });
    expect(JSON.stringify(next)).not.toContain(profile);
    // Ten chips buy nothing, so there is no shop beside the perks. Eighty always do: the first offer is a common one.
    expect(next).toMatchObject({ started: false, run: { offers: [] } });
    await saveRun(profile, { ...summary, id: "won", outcome: "won", achievements: ["topOfTheTable"] });
    await act(phone, { type: "giveUp" });
    const shop = (await act(phone, { type: "start" }))!;
    expect(shop).toMatchObject({ started: false, run: { status: "opening" } });
    expect(shop.run!.purse).toBeGreaterThanOrEqual(80);
    const affordable = shop.run!.offers.find((o) => UPGRADES[o].price <= shop.run!.purse)!;
    expect((await control(table, { type: "buy", upgrade: affordable })).run!.upgrades).toEqual([affordable]);
    await expect(act(phone, { type: "advance" })).rejects.toThrow(/Choose a perk/);
    await expect(control(table, { type: "charm", charm: "constructor" })).rejects.toThrow(/no such perk/);
    // Either device may choose, and think again until the deal.
    await control(table, { type: "charm", charm: shop.run!.charms[0] });
    expect((await act(phone, { type: "charm", charm: shop.run!.charms[1] }))!.run!.charm).toBe(shop.run!.charms[1]);
    expect((await act(phone, { type: "advance" }))!).toMatchObject({ started: true, run: { status: "playing" } });
  });

  it("starts a run without them when they cannot be read, and saves the last run before it is replaced", async () => {
    online();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const profile = "55555555-5555-4555-8555-555555555555";
    const { phone } = await seated(profile);
    await act(phone, { type: "start" });
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "wrong");
    await act(phone, { type: "giveUp" });
    expect((await act(phone, { type: "start" }))!.run).toMatchObject({ status: "opening", purse: 0, pastUnread: true });
    await act(phone, { type: "giveUp" });
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", mock.regularToken);
    expect((await act(phone, { type: "start" }))!.run).toMatchObject({ pastUnread: false });
    expect((await readProgress(profile)).recent.map((r) => r.outcome)).toEqual(["playing", "abandoned", "playing"]);
  });

  it("belongs to a random id and to nothing else a phone might send", () => {
    expect(validProfile(PROFILE)).toBe(PROFILE);
    for (const bad of ["", "kris", `${PROFILE}x`, "*", 5, null]) expect(validProfile(bad)).toBeNull();
  });
});

describe("the daily run", () => {
  it("turns over at midnight in New York, and is worked out the same way each time without giving itself away", () => {
    expect(today(Date.UTC(2026, 11, 28, 4, 59))).toBe("2026-12-27");
    expect(today(Date.UTC(2026, 11, 28, 5, 0))).toBe("2026-12-28");
    expect(dailySeed("2026-12-28")).toBe(dailySeed("2026-12-28"));
    expect(dailySeed("2026-12-28")).not.toBe(dailySeed("2026-12-29"));
    const without = dailySeed("2026-12-28");
    vi.stubEnv("TABLE_SECRET", "something else");
    expect(dailySeed("2026-12-28")).not.toBe(without);
  });

  it("starts from either screen, the same on two tables, and its best is in the player’s progress", async () => {
    online();
    const mine = "11111111-7a0c-4b7e-9d3a-3f6f0c6b1a11";
    const [one, two] = [await seated(mine), await seated(null)];
    const a = (await act(one.phone, { type: "start", daily: true }))!;
    const b = await control(two.table, { type: "start", daily: true });
    expect(a.run!.daily).toBe(today(Date.now()));
    expect(b.run!.charms).toEqual(a.run!.charms);
    expect(JSON.stringify(a)).not.toContain(String(dailySeed(a.run!.daily!)));
    // Begun is tried: giving up after one look at the deal is not a free one.
    expect((await readProgress(mine)).daily).toMatchObject({ tries: 1 });
    await act(one.phone, { type: "charm", charm: a.run!.charms[0] });
    await act(one.phone, { type: "advance" });
    await act(one.phone, { type: "giveUp" });
    expect((await readProgress(mine)).daily).toMatchObject({ day: a.run!.daily, tries: 1, roundsCleared: 0 });
  });
});

describe("the shop’s commands", () => {
  it("are taken from either screen, and refused in words", async () => {
    online();
    const { table, phone } = await seated(null);
    await act(phone, { type: "start" });
    await expect(act(phone, { type: "tier", tier: 1 })).rejects.toThrow("tier before it");
    await expect(control(table, { type: "reroll" })).rejects.toThrow("between rounds");
    await expect(control(table, { type: "sell", upgrade: "dots" })).rejects.toThrow("do not have that");
    expect((await control(table, { type: "tier", tier: 0 })).run!.tier).toBe(0);
  });
});
