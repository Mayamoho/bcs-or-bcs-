import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { inBangla, messages, patterns } from "./errors";

// all code of the API and the client that can send a message
const go = readdirSync("../api/internal", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".go") && !f.endsWith("_test.go"));
const code = [...go.map((f) => join("../api/internal", f)), "src/lib/api.ts"].map((f) => readFileSync(f, "utf8")).join("\n");

test("every message in Bangla still exists in the code", () => {
  for (const [en, bn] of Object.entries(messages)) {
    expect(code, en).toContain(`"${en}"`);
    expect(bn, en).toMatch(/[\u0980-\u09ff]/);
  }
});

test("messages with numbers keep their numbers", () => {
  // the sentences of the API, with values filled in
  const sentences = {
    "%s: the Free plan includes %d a day. It resets at midnight, or you can go Pro for unlimited practice.": "Quick Commute Run: the Free plan includes 3 a day. It resets at midnight, or you can go Pro for unlimited practice.",
    "You reached today's limit of %d for %s. It resets at midnight.": "You reached today's limit of 20 for Challenge. It resets at midnight.",
    "On the Free plan a custom quiz can have up to %d questions.": "On the Free plan a custom quiz can have up to 20 questions.",
    "A custom quiz can have %d to %d questions.": "A custom quiz can have 5 to 100 questions.",
    "Write a question with 3 to %d characters.": "Write a question with 3 to 300 characters.",
    " was not found.": "This exam was not found.",
  };
  expect(Object.keys(sentences)).toHaveLength(patterns.length);
  for (const [format, message] of Object.entries(sentences)) {
    expect(code, format).toContain(`"${format}"`);
    expect(inBangla(message)).toMatch(/^[^$]*[\u0980-\u09ff][^$]*$/);
  }
  expect(inBangla(Object.values(sentences)[0])).toContain("Quick Commute Run: দিনে ৩টি");
  expect(inBangla("An unknown message.")).toBe("An unknown message.");
});
