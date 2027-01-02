import data from "./lessons.json";

type Note = { title: string; rule: string; example: string; prompt: string; answer: string };
type Book = { title: string; slug: string; lessons: Record<string, Note> };
export const books: Record<string, Book> = data;
export function lessonFor(subject: string, topic: string) {
  if (!Object.hasOwn(books, subject)) return;
  const book = books[subject];
  const page = Object.keys(book.lessons).indexOf(topic) + 1;
  if (!page) return;
  return { ...book.lessons[topic], pdf: `/study/${book.slug}.pdf#page=${page}`, page };
}
