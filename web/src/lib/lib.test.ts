import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "./api";
import { dictionaries, fill, singular } from "./i18n";
import { safeNext } from "./session";

afterEach(() => vi.unstubAllGlobals());

/** Answers requests with the given responses, in order. */
function server(...answers: [number, unknown][]) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (path: string) => {
    calls.push(path);
    const [status, body] = answers.shift() ?? [500, null];
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  });
  return calls;
}

describe("api client", () => {
  it("renews an expired session once and repeats the request", async () => {
    const calls = server([401, { error: { code: "UNAUTHORIZED", message: "x" } }], [200, {}], [200, { ok: 1 }]);
    expect(await api("/me")).toEqual({ ok: 1 });
    expect(calls).toEqual(["/api/v1/me", "/api/v1/auth/refresh", "/api/v1/me"]);
  });
  it("gives up when the login has really ended", async () => {
    server([401, { error: { code: "UNAUTHORIZED", message: "x" } }], [401, {}]);
    await expect(api("/me")).rejects.toMatchObject({ status: 401 });
  });
  it("does not renew after a wrong password", async () => {
    const calls = server([401, { error: { code: "BAD_LOGIN", message: "Wrong" } }]);
    await expect(api("/auth/login", "POST", {})).rejects.toBeInstanceOf(ApiError);
    expect(calls).toHaveLength(1);
  });
  it("turns the error page of a sleeping server into a friendly message", async () => {
    server([502, "<html>Bad gateway</html>"]);
    await expect(api("/plans")).rejects.toMatchObject({ status: 0, code: "OFFLINE" });
  });
});

describe("words", () => {
  it("has the same placeholders in both languages", () => {
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [key, text] of Object.entries(dictionaries.en)) expect(holes(dictionaries.bn[key as keyof typeof dictionaries.bn]), key).toEqual(holes(text));
  });
  it("fills placeholders", () => expect(fill("{a} to {b}", { a: 1, b: "x" })).toBe("1 to x"));
});

it("opens only pages of this site after login", () => {
  expect(safeNext("?next=/exam/1")).toBe("/exam/1");
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", ""]) expect(safeNext(`?next=${encodeURIComponent(bad)}`)).toBe("/home");
});

it("writes one of something without an s", () => {
  expect(singular("1 questions, 1 minutes")).toBe("1 question, 1 minute");
  expect(singular("You need 1 more marks.")).toBe("You need 1 more mark.");
  expect(singular("11 questions, 2.1 marks, 1,041 questions, 0.1 marks")).toBe("11 questions, 2.1 marks, 1,041 questions, 0.1 marks");
});
