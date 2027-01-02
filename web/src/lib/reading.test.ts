import { books, lessonFor } from "./lessons";
import { expect, test } from "vitest";
import { reading, resourceTitle, syllabus } from "./reading";

test("all ten subjects have a bilingual lesson and specific reading links", () => {
  expect(Object.keys(reading)).toHaveLength(10);
  expect(syllabus).toMatch(/office-bpsc.*[.]pdf$/);
  for (const shelf of Object.values(reading)) {
    expect(shelf.prompt.bn).toMatch(/[অ-হ]/);
    expect(shelf.prompt.en).toMatch(/[a-z]/);
    expect(shelf.pages.length).toBeGreaterThanOrEqual(2);
    for (const p of shelf.pages) {
      const url = new URL(p.url);
      expect(url.protocol).toBe("https:");
      expect(url.pathname).not.toBe("/");
      expect(url.search).toBe("");
      for (const lang of ["en", "bn"] as const) {
        expect(resourceTitle(p, lang)).toContain(p[lang]);
        expect(resourceTitle(p, lang).includes("(PDF)")).toBe(url.pathname.endsWith(".pdf"));
      }
    }
  }
});

test("every lesson resolves to its own PDF page without unrelated fallback links", () => {
  const pages = new Set<string>();
  for (const [subject, book] of Object.entries(books)) {
    expect(lessonFor(subject, "Unknown")).toBeUndefined();
    for (const topic of Object.keys(book.lessons)) {
      const note = lessonFor(subject, topic)!;
      expect(note.answer.length).toBeGreaterThan(0);
      expect(note.example).toMatch(/[অ-হ]/);
      pages.add(note.pdf);
    }
  }
  expect(pages.size).toBe(52);
  expect(lessonFor("Unknown", "History")).toBeUndefined();
});
