import { expect, test } from "vitest";
import { parentOf } from "./back";

test("every page knows the page above it", () => {
  const up = { "/play/cards": "/play", "/play": "/home", "/past": "/home", "/past/46": "/past", "/past/topic/3": "/past", "/leaderboard": "/home", "/streak": "/home", "/more": "/home", "/features": "/", "/walkthrough": "/", "/vault": "/home", "/me": "/home", "/result/1": "/progress", "/exam/1": "/home", "/checkout": "/pricing", "/pricing": "/", "/login": "/", "/try": "/", "/admin/results/1": "/admin/results", "/admin/results": "/admin", "/admin/users": "/admin" };
  for (const [path, parent] of Object.entries(up)) expect(parentOf(path), path).toBe(parent);
  expect(parentOf("/vault", "?topic=12")).toBe("/vault"); // one topic leads to all topics
});

test("going up always ends on a start page", () => {
  for (const path of ["/play/match", "/result/9", "/checkout", "/admin/results/3", "/register", "/coach"]) {
    let at = path;
    for (let i = 0; i < 4 && !["/", "/home", "/admin"].includes(at); i++) at = parentOf(at);
    expect(["/", "/home", "/admin"], path).toContain(at);
  }
});
