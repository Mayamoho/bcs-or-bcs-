import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { groups } from "./features";
import { examDay, paperSize } from "./past";

const all = groups.flatMap((g) => g.items);

test("every feature leads to a page that exists", () => {
  for (const f of all) expect(existsSync(`src/app${f.href}/page.tsx`) || existsSync(`src/app/(app)${f.href}/page.tsx`), f.href).toBe(true);
});

test("features have both languages, and no title appears twice", () => {
  for (const f of all) {
    expect(f.title.bn, f.title.en).not.toBe(""); // names such as Quick Commute Run stay the same in Bangla
    expect(f.text.bn, f.title.en).toMatch(/[\u0980-\u09ff]/);
    expect(f.text.en).not.toMatch(/[\u0980-\u09ff]/);
  }
  expect(new Set(all.map((f) => f.title.en)).size).toBe(all.length);
});

test("the preliminary grew to 200 questions with the 35th BCS", () => {
  expect([paperSize(34), paperSize(35)]).toEqual([100, 200]);
  expect(examDay(46)).toBe("2024-04-26");
  expect(examDay(99)).toBeUndefined();
});
