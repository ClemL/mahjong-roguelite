import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeEndpoint, parseStartRedis, provisionDatabase } from "../provision";

const PAGE = [
  "# Your Redis database is ready",
  "**Database ID:** `abc`",
  "**Endpoint:** [https://eager-owl-1.upstash.io](https://eager-owl-1.upstash.io).",
  "**Token:** `secret`",
  "**Expires:** Tue, 29 Dec 2026 00:00:00 GMT.",
].join("\n");

afterEach(() => vi.unstubAllGlobals());

describe("start-redis", () => {
  it("reads the database out of the page it answers with", () => {
    expect(parseStartRedis(PAGE, "x")).toEqual({
      id: "abc",
      url: "https://eager-owl-1.upstash.io",
      token: "secret",
      expires: "Tue, 29 Dec 2026 00:00:00 GMT",
    });
    expect(() => parseStartRedis("# Sorry", "x")).toThrow(/without an endpoint/);
  });

  it("takes the endpoint with or without a scheme, a link or backticks", () => {
    for (const raw of ["`a.upstash.io`", "a.upstash.io.", "<https://a.upstash.io/>"]) {
      expect(normalizeEndpoint(raw)).toBe("https://a.upstash.io");
    }
  });

  it("tries again under the same key when the connection drops, so it never makes two", async () => {
    const keys: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: { headers: Record<string, string> }) => {
      keys.push(init.headers["Idempotency-Key"]);
      if (keys.length === 1) throw new TypeError("fetch failed");
      return new Response(PAGE, { status: 201 });
    });
    expect((await provisionDatabase()).id).toBe("abc");
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });
});
