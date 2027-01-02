"use client";
import { useState } from "react";
import { Lesson } from "@/components/lesson";
import { PublicHeader } from "@/components/shell";
import { LinkButton, Select } from "@/components/ui";
import { books } from "@/lib/lessons";
import { useText } from "@/lib/i18n";

// This library remains usable while the API is starting or the visitor is signed out.
export default function StudyPage() {
  const { lang, n } = useText();
  const bn = lang === "bn";
  const [subject, setSubject] = useState(Object.keys(books)[0]);
  const book = books[subject];
  const [current, setCurrent] = useState("");
  const topics = Object.keys(book.lessons);
  const topic = current || topics[0];
  const next = topics[topics.indexOf(topic) + 1];
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <h1>{bn ? "বিষয়ভিত্তিক পড়ার নোট" : "Bangla study notes"}</h1>
        <p className="mt-1 text-soft">{bn ? "আগে উদাহরণটি পড়ুন। তারপর উত্তর না দেখে নিজে চেষ্টা করুন।" : "Read the example in Bangla, try the question, then check your answer."}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Select label={bn ? "বিষয়" : "Subject"} value={subject} onChange={e => { setSubject(e.target.value); setCurrent(""); }}>
            {Object.entries(books).map(([name, b]) => <option key={name} value={name}>{bn ? b.title : name}</option>)}
          </Select>
          <Select label={bn ? "অধ্যায়" : "Topic"} value={topic} onChange={e => setCurrent(e.target.value)}>
            {topics.map(t => <option key={t} value={t}>{bn ? book.lessons[t].title : t}</option>)}
          </Select>
        </div>
        <Lesson subject={subject} topic={topic} key={subject + topic} />
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <LinkButton href={`/search?lesson=${book.slug}&unit=${encodeURIComponent(topic)}#practice`}>{bn ? "এই অধ্যায়ের প্রশ্ন অনুশীলন করুন" : "Practise this topic"}</LinkButton>
          {next && <button className="min-h-11 font-semibold text-link underline" onClick={() => setCurrent(next)}>{bn ? "পরের অধ্যায়" : "Next topic"} →</button>}
        </div>
        <h2 className="mt-9">{bn ? "পুরো বিষয়ের নোট ডাউনলোড করুন" : "Download a subject PDF"}</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {Object.entries(books).map(([name, b]) => (
            <li key={name}><a className="box flex min-h-14 items-center justify-between gap-3 p-3 text-link hover:underline" href={`/study/${b.slug}.pdf`} download>
              <span>{bn ? b.title : name}</span><span className="shrink-0 text-sm">PDF · {n(Object.keys(b.lessons).length)} {bn ? "পৃষ্ঠা" : "pages"}</span>
            </a></li>
          ))}
        </ul>
      </main>
    </>
  );
}
