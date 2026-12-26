import { afterEach, describe, expect, it, vi } from "vitest";
import { type Handle, open, seal } from "../seal";

const HANDLE: Handle = { k: "p", g: "table", n: "device", d: { u: "https://db.example", t: "database-token" } };

afterEach(() => vi.unstubAllEnvs());

describe("sealed handles", () => {
  it("open to what was sealed, and show nothing of it meanwhile", () => {
    const sealed = seal(HANDLE);
    expect(open(sealed)).toEqual(HANDLE);
    expect(sealed).toMatch(/^[\w-]+(\.[\w-]+)*$/);
    expect(Buffer.from(sealed, "base64url").toString("latin1")).not.toContain("database-token");
  });

  it("come out the same each time, so the tablet's code holds still between polls", () => {
    expect(seal(HANDLE)).toBe(seal(HANDLE));
    expect(seal({ ...HANDLE, n: "other" })).not.toBe(seal(HANDLE));
  });

  it("refuse anything changed, cut short, made up or sealed with another key", () => {
    const sealed = seal(HANDLE);
    const middle = Math.floor(sealed.length / 2);
    const changed = sealed.slice(0, middle) + (sealed[middle] === "A" ? "B" : "A") + sealed.slice(middle + 1);
    for (const bad of [changed, sealed.slice(0, -4), "", "nonsense", null, undefined]) expect(open(bad)).toBeNull();
    vi.stubEnv("TABLE_SECRET", "another key entirely");
    expect(open(sealed)).toBeNull();
  });
});
