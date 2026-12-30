// The list behind the Features page. Every feature has a title and one sentence in both languages,
// the address where it lives, and who can use it.
import type { Lang } from "./i18n";

export type Who = "all" | "free" | "pro";
export type Feature = { href: string; who: Who; icon: string; title: Record<Lang, string>; text: Record<Lang, string> };
export type Group = { tone: "sky" | "lime" | "pink" | "orange" | "lilac" | "mint"; title: Record<Lang, string>; items: Feature[] };

export const groups: Group[] = [
  {
    tone: "orange",
    title: { bn: "পরীক্ষা", en: "Exams" },
    items: [
      { href: "/home", who: "free", icon: "bus", title: { bn: "সংক্ষিপ্ত পরীক্ষা", en: "Quick Commute Run" }, text: { bn: "৩০ মিনিটে ৫০টি MCQ। বাসে বা মেট্রোতে এক হাতেই পরীক্ষা দেওয়া যায় এবং ইন্টারনেট চলে গেলেও উত্তর সেভ থাকে।", en: "50 MCQs in 30 minutes. Easy to take with one hand on a bus or metro, and your answers stay saved if the internet drops." } },
      { href: "/home", who: "free", icon: "file", title: { bn: "পূর্ণাঙ্গ মক টেস্ট", en: "Full Mock Exam" }, text: { bn: "সিলেবাসের মানবণ্টন অনুযায়ী ১০০টি প্রশ্নের পূর্ণাঙ্গ মডেল টেস্ট, সময় ৬০ মিনিট।", en: "A full model test with 100 questions in 60 minutes, following the mark distribution of the syllabus." } },
      { href: "/home", who: "pro", icon: "award", title: { bn: "বিসিএস মডেল টেস্ট", en: "BCS 200 Model Test" }, text: { bn: "আসল প্রিলিমিনারির মতো ২০০টি প্রশ্ন ও ২ ঘণ্টা সময়ে নিজের প্রস্তুতি যাচাই করুন।", en: "Check your preparation with 200 questions in 2 hours, the same as the real preliminary." } },
      { href: "/home", who: "free", icon: "target", title: { bn: "দৈনিক অনুশীলন", en: "Daily Practice" }, text: { bn: "প্রতিদিন ১০টি প্রশ্নের ছোট পরীক্ষা, সব বিষয় মিলিয়ে অথবা পছন্দের একটি বিষয়ে।", en: "A short daily test of 10 questions, from all subjects or one subject of your choice." } },
      { href: "/quiz", who: "free", icon: "sliders", title: { bn: "কাস্টম কুইজ", en: "Custom quiz" }, text: { bn: "বিষয়, প্রশ্নসংখ্যা ও সময় নিজে বেছে নিয়ে কুইজ দিন। Pro প্যাকেজে আগে যেসব প্রশ্নে ভুল করেছেন, সেগুলো দিয়েও কুইজ দিতে পারবেন।", en: "Choose your subjects, question count and time limit. With Pro you can also build a quiz from your own mistakes." } },
      { href: "/try", who: "all", icon: "play", title: { bn: "ফ্রি ডেমো পরীক্ষা", en: "Demo exam" }, text: { bn: "অ্যাকাউন্ট ছাড়াই ৫ মিনিটে ১০টি প্রশ্নের পরীক্ষা দিন এবং সঙ্গে সঙ্গে ব্যাখ্যাসহ ফলাফল দেখুন।", en: "Take a 10-question exam in 5 minutes without an account and get your result with explanations." } },
      { href: "/home", who: "free", icon: "clock", title: { bn: "পরীক্ষার সময়", en: "Exam timer" }, text: { bn: "পেজ রিফ্রেশ করলেও সময় ঠিক থাকে। সময় শেষ হলে পরীক্ষা স্বয়ংক্রিয়ভাবে জমা হয়ে যায়।", en: "Refreshing the page keeps the timer running. Your answers are submitted when time runs out." } },
      { href: "/home", who: "free", icon: "flag", title: { bn: "প্রশ্ন তালিকা ও রিভিউ", en: "Question list and Mark for Review" }, text: { bn: "কোন প্রশ্নের উত্তর দিয়েছেন, কোনটি বাকি আর কোনটি রিভিউতে রেখেছেন, এক জায়গায় দেখুন।", en: "See in one place which questions you have answered, skipped or marked for review." } },
      { href: "/home", who: "free", icon: "circle", title: { bn: "OMR শিট", en: "OMR sheet" }, text: { bn: "আসল পরীক্ষার মতো OMR শিটে বৃত্ত ভরাট করে উত্তর দেওয়ার অনুশীলন করুন।", en: "Practise answering on an OMR sheet by filling in circles, as in the real exam." } },
    ],
  },
  {
    tone: "sky",
    title: { bn: "প্রশ্নব্যাংক", en: "Question bank" },
    items: [
      { href: "/past", who: "free", icon: "library", title: { bn: "২৭তম থেকে ৫০তম বিসিএস", en: "27th to 50th BCS" }, text: { bn: "২০০৫ থেকে ২০২৬ সাল পর্যন্ত ১৯টি বিসিএস প্রিলিমিনারিতে আসা তথ্যের ওপর MCQ।", en: "MCQs on what 19 BCS preliminary exams asked between 2005 and 2026." } },
      { href: "/past", who: "free", icon: "list", title: { bn: "টপিকভিত্তিক অনুশীলন", en: "Topic-wise practice" }, text: { bn: "ব্যাকরণ, সংবিধান বা জ্যামিতির মতো যেকোনো টপিকের বিগত বছরের সব প্রশ্ন একসঙ্গে অনুশীলন করুন।", en: "Practise all past questions of a topic together, such as grammar, the constitution or geometry." } },
      { href: "/search", who: "free", icon: "search", title: { bn: "প্রশ্ন সার্চ", en: "Question search" }, text: { bn: "যেকোনো শব্দ, নাম বা সাল লিখে প্রশ্ন খুঁজুন। বানান ভুল হলেও সঠিক প্রশ্ন পাবেন।", en: "Search by any word, name or year. You will find the right question even with a spelling mistake." } },
      { href: "/search", who: "free", icon: "bookmark", title: { bn: "প্রশ্ন সেভ করা", en: "Saved questions" }, text: { bn: "গুরুত্বপূর্ণ প্রশ্ন সেভ করে রাখুন এবং পরে এক জায়গা থেকে রিভিশন দিন।", en: "Save important questions and revise them later from one place." } },
      { href: "/past", who: "free", icon: "book", title: { bn: "ব্যাখ্যাসহ প্রশ্নোত্তর", en: "Questions with explanations" }, text: { bn: "প্রতিটি প্রশ্নের সঠিক উত্তর, সহজ ব্যাখ্যা ও রেফারেন্স পড়ুন। কোনো দৈনিক লিমিট নেই।", en: "Read the correct answer, a simple explanation and references for each question. There is no daily limit." } },
    ],
  },
  {
    tone: "pink",
    title: { bn: "রিভিশন", en: "Revision" },
    items: [
      { href: "/vault", who: "free", icon: "archive", title: { bn: "ভুলের খাতা", en: "Mistake Vault" }, text: { bn: "পরীক্ষায় ভুল ও বাদ দেওয়া সব প্রশ্ন বিষয় ও টপিক অনুযায়ী জমা থাকে।", en: "All the questions you got wrong or skipped, sorted by subject and topic." } },
      { href: "/vault", who: "pro", icon: "repeat", title: { bn: "ভুলের খাতা থেকে পরীক্ষা", en: "Retake until mastered" }, text: { bn: "আগে যেসব প্রশ্নে ভুল করেছেন, সেগুলো নিয়ে আবার পরীক্ষা দিন। পরপর দুবার সঠিক হলে প্রশ্নটি আয়ত্ত হয়েছে বলে ধরা হয়।", en: "Take exams with your missed questions. Two correct answers in a row, and the question is mastered." } },
      { href: "/play/cards", who: "free", icon: "layers", title: { bn: "ফ্ল্যাশকার্ড", en: "Flashcards" }, text: { bn: "গুরুত্বপূর্ণ তথ্য মনে রাখতে ফ্ল্যাশকার্ডে রিভিশন দিন। যেগুলো পারেননি সেগুলো পরদিন আবার আসবে।", en: "Revise key facts with flashcards. The ones you missed come back the next day." } },
      { href: "/play", who: "free", icon: "zap", title: { bn: "কুইজ গেম", en: "Quiz games" }, text: { bn: "৬০ সেকেন্ডের কুইজ ও উত্তর মেলানোর গেম খেলতে খেলতে রিভিশন দিন।", en: "Revise with a 60-second quiz and an answer-matching game." } },
    ],
  },
  {
    tone: "lime",
    title: { bn: "নিয়মিত অনুশীলন", en: "Regular practice" },
    items: [
      { href: "/challenge", who: "free", icon: "swords", title: { bn: "বন্ধুকে চ্যালেঞ্জ", en: "Challenge a friend" }, text: { bn: "বিষয়, অধ্যায় ও প্রশ্নসংখ্যা বেছে বন্ধুকে লিংক পাঠান। একই প্রশ্নে কে কত পেলেন দেখুন।", en: "Pick a subject, topics and length. Share the same questions with a friend and compare scores." } },
      { href: "/streak", who: "free", icon: "flame", title: { bn: "স্ট্রিক ও ব্যাজ", en: "Streak and badges" }, text: { bn: "প্রতিদিন অনুশীলন করে স্ট্রিক ধরে রাখুন এবং ৮টি ব্যাজ অর্জন করুন।", en: "Practise every day to keep your streak and earn 8 badges." } },
      { href: "/leaderboard", who: "free", icon: "trophy", title: { bn: "লিডারবোর্ড", en: "Leaderboard" }, text: { bn: "সাপ্তাহিক ও মাসিক র‍্যাংকিংয়ে অন্য পরীক্ষার্থীদের তুলনায় আপনার অবস্থান দেখুন।", en: "See your rank among other learners, by week and by month." } },
      { href: "/home", who: "free", icon: "check", title: { bn: "আজকের স্টাডি প্ল্যান", en: "Today's tasks" }, text: { bn: "আপনার ভুল ও দুর্বল বিষয় অনুযায়ী প্রতিদিন ৩-৪টি কাজ ঠিক করে দেওয়া হয়।", en: "Every day you get 3 or 4 tasks based on your mistakes and weak subjects." } },
    ],
  },
  {
    tone: "mint",
    title: { bn: "প্রোগ্রেস", en: "Progress" },
    items: [
      { href: "/progress", who: "free", icon: "chart", title: { bn: "ফলাফল ও বিশ্লেষণ", en: "Result and analysis" }, text: { bn: "স্কোর, শতাংশ, পাস-ফেল এবং প্রতিটি বিষয়ে আপনার পারফরম্যান্স দেখুন।", en: "Your score, percentage, pass or fail, and performance in each subject." } },
      { href: "/results", who: "free", icon: "check", title: { bn: "সব ফলাফল", en: "All results" }, text: { bn: "আপনার দেওয়া সব পরীক্ষার ফলাফল এক জায়গায়, পরীক্ষার ধরন ও পাস-ফেল ফিল্টারসহ।", en: "The results of all your exams in one place, with filters for exam type and pass or fail." } },
      { href: "/progress", who: "pro", icon: "grid", title: { bn: "২০০ নম্বরের বিশ্লেষণ", en: "Marks analysis" }, text: { bn: "আজ পরীক্ষা হলে কত নম্বর পেতেন এবং কোন টপিকে নম্বর হারাচ্ছেন, বিস্তারিত দেখুন।", en: "See how much you would score today and which topics cost you marks." } },
      { href: "/progress", who: "pro", icon: "route", title: { bn: "টার্গেট প্ল্যানার", en: "Target planner" }, text: { bn: "টার্গেট নম্বর বেছে নিন। তারপর কোন বিষয়ে কতটা উন্নতি দরকার, তা জেনে নিন।", en: "Set your target marks and see how much you need to improve in each subject." } },
      { href: "/progress", who: "pro", icon: "dice", title: { bn: "Guess Coach", en: "Guess Coach" }, text: { bn: "আন্দাজে উত্তর দিয়ে আপনার নম্বর বাড়ছে নাকি কমছে, তার হিসাব দেখুন।", en: "Find out whether your guesses raise or lower your score." } },
    ],
  },
  {
    tone: "lilac",
    title: { bn: "AI Coach", en: "AI Coach" },
    items: [
      { href: "/coach", who: "pro", icon: "calendar", title: { bn: "৭ দিনের স্টাডি প্ল্যান", en: "7-day study plan" }, text: { bn: "শেষ ২০টি পরীক্ষা, পড়ার অভ্যাস ও টার্গেট অনুযায়ী আপনার জন্য তৈরি প্ল্যান।", en: "A plan based on your last 20 exams, study habits and target." } },
      { href: "/coach", who: "pro", icon: "message", title: { bn: "AI Coach-কে প্রশ্ন", en: "Ask AI Coach" }, text: { bn: "প্রস্তুতি নিয়ে যেকোনো প্রশ্ন করুন এবং নিজের ফলাফল অনুযায়ী উত্তর পান।", en: "Ask anything about your preparation and get an answer based on your own results." } },
      { href: "/progress", who: "pro", icon: "sparkles", title: { bn: "সহজ ভাষায় AI ব্যাখ্যা", en: "Explain simply with AI" }, text: { bn: "ভুল উত্তরের কারণ, বাস্তব উদাহরণ ও রেফারেন্সসহ সহজ ব্যাখ্যা পড়ুন।", en: "A simple explanation of your mistake, with a real-life example and references." } },
    ],
  },
];
