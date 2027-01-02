"use client";
import { useText } from "@/lib/i18n";
import { lessonFor } from "@/lib/lessons";

export function Lesson({ subject, topic }: { subject: string; topic: string }) {
  const note = lessonFor(subject, topic);
  const { lang, n } = useText();
  if (!note) return null;
  return (
    <section className="box mt-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 lang="bn">{note.title}</h2>
        <a href={note.pdf} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-link underline">
          {lang === "bn" ? "বাংলা নোট · পৃষ্ঠা " : "Bangla notes · page "}{n(note.page)} (PDF)
        </a>
      </div>
      <div lang="bn" className="max-w-prose">
        <p>{note.rule}</p>
        <p className="my-3 rounded-lg bg-sheet p-3"><b>উদাহরণ</b> — {note.example}</p>
        <p className="font-semibold">{note.prompt}</p>
        <details>
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-link">উত্তর মিলিয়ে নিন</summary>
          <p>{note.answer}</p>
        </details>
      </div>
    </section>
  );
}
