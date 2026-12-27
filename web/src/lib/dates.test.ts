import { expect, test } from "vitest";
import { day, endOfDay, inputDay, moment } from "./dates";

// Staff and reviewers may sit in any time zone. The platform always counts days in Dhaka.
process.env.TZ = "America/Los_Angeles";

test("a date without a time stays the same day everywhere", () => {
  expect(day("2026-12-14")).toBe("14 Dec 2026");
});

test("times are shown in Dhaka, where the daily limits reset at midnight", () => {
  expect(day("2026-12-27T20:30:00Z")).toBe("28 Dec 2026"); // 02:30 at night in Dhaka
  expect(moment("2026-12-27T20:30:00Z")).toBe("28 Dec, 02:30");
  expect(day(null)).toBe("Never");
});

test("a partner code is valid until the end of its last day in Dhaka", () => {
  expect(endOfDay("2027-01-02")).toBe("2027-01-02T17:59:59.000Z"); // 23:59:59 in Dhaka
  expect(inputDay(endOfDay("2027-01-02"))).toBe("2027-01-02"); // the form shows the same day again
});
