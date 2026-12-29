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
      { href: "/home", who: "free", icon: "bus", title: { bn: "কুইক কমিউট রান", en: "Quick Commute Run" }, text: { bn: "৩০ মিনিটে ৫০টি প্রশ্ন, এক হাতে দেওয়ার মতো। নেট চলে গেলেও উত্তর ফোনে থেকে যায়।", en: "50 questions in 30 minutes, made for one thumb. Answers stay on the phone when the network drops." } },
      { href: "/home", who: "free", icon: "file", title: { bn: "পূর্ণাঙ্গ মডেল টেস্ট", en: "Full Mock Exam" }, text: { bn: "৬০ মিনিটে ১০০টি প্রশ্ন, সিলেবাসের নম্বর অনুযায়ী ভাগ করা।", en: "100 questions in 60 minutes, spread like the official syllabus." } },
      { href: "/home", who: "pro", icon: "award", title: { bn: "বিসিএস ২০০ মডেল টেস্ট", en: "BCS 200 Model Test" }, text: { bn: "আসল পরীক্ষার মতো ২০০টি প্রশ্ন আর দুই ঘণ্টা।", en: "200 questions in two hours, like the real exam." } },
      { href: "/home", who: "free", icon: "target", title: { bn: "ডেইলি প্র্যাকটিস", en: "Daily Practice" }, text: { bn: "দশটি প্রশ্ন, সব বিষয় থেকে বা পছন্দের একটি বিষয় থেকে।", en: "Ten questions from all subjects or from the one you choose." } },
      { href: "/quiz", who: "free", icon: "sliders", title: { bn: "নিজের কুইজ", en: "Build your own quiz" }, text: { bn: "বিষয়, প্রশ্নের সংখ্যা আর গতি নিজে বাছুন। প্রো-তে নিজের ভুল থেকেও।", en: "Choose the subjects, the number of questions and the pace. With Pro also from your own mistakes." } },
      { href: "/try", who: "all", icon: "play", title: { bn: "মিনি পরীক্ষা", en: "Mini exam" }, text: { bn: "অ্যাকাউন্ট ছাড়াই পাঁচ মিনিটে দশটি প্রশ্ন, সঙ্গে দেখা উত্তরপত্র।", en: "Ten questions in five minutes with a marked answer sheet, no account needed." } },
      { href: "/home", who: "free", icon: "clock", title: { bn: "সার্ভারের ঘড়ি", en: "A clock on our server" }, text: { bn: "পাতা রিফ্রেশ করলেও সময় ঠিক থাকে। সময় শেষ হলে খাতা নিজেই জমা হয়।", en: "The time stays right after a refresh, and the exam submits itself at the end." } },
      { href: "/home", who: "free", icon: "flag", title: { bn: "প্রশ্ন তালিকা ও চিহ্ন", en: "Palette and Mark for Review" }, text: { bn: "কোন প্রশ্ন বাকি আর কোনটি আবার দেখবেন, এক নজরে। জমা দেওয়ার আগে অ্যাপ জিজ্ঞেস করে।", en: "See at a glance what is open and what you marked. The app asks before you submit." } },
      { href: "/home", who: "free", icon: "circle", title: { bn: "বৃত্ত ভরাটের উত্তরপত্র", en: "An answer sheet with bubbles" }, text: { bn: "পরীক্ষার হলের ওএমআর খাতার মতো, সব প্রশ্ন এক পাতায়।", en: "All questions on one sheet, like the OMR form in the exam hall." } },
    ],
  },
  {
    tone: "sky",
    title: { bn: "প্রশ্নব্যাংক", en: "Question bank" },
    items: [
      { href: "/past", who: "free", icon: "library", title: { bn: "২৭তম থেকে ৫০তম বিসিএস", en: "The 27th to the 50th BCS" }, text: { bn: "১৯টি পরীক্ষার আলাদা ফোল্ডার, ২০০৫ থেকে ২০২৬।", en: "A folder for each of 19 exams, from 2005 to 2026." } },
      { href: "/past", who: "free", icon: "list", title: { bn: "বিষয় ধরে অনুশীলন", en: "Practice by topic" }, text: { bn: "ব্যাকরণ, সংবিধান বা জ্যামিতি: এক বিষয়ের সব আগের প্রশ্ন একসঙ্গে।", en: "Grammar, constitution or geometry: all past questions of one topic together." } },
      { href: "/search", who: "free", icon: "search", title: { bn: "সব প্রশ্নে খোঁজা", en: "Search all questions" }, text: { bn: "একটি শব্দ, নাম বা সাল লিখুন। বানান ভুল হলেও প্রশ্নটি পাবেন।", en: "Type a word, a name or a year. Spelling mistakes are fine." } },
      { href: "/search", who: "free", icon: "bookmark", title: { bn: "প্রশ্ন রেখে দেওয়া", en: "Save a question" }, text: { bn: "পড়তে পড়তে দরকারি প্রশ্ন ভাণ্ডারে তুলে রাখুন।", en: "Keep a useful question in your vault while you read." } },
      { href: "/past", who: "free", icon: "book", title: { bn: "উত্তরসহ পড়া", en: "Read with answers" }, text: { bn: "ব্যাখ্যা, সহজ উদাহরণ ও সূত্রসহ। দৈনিক কোনো সীমা নেই।", en: "With an explanation, a simple example and sources. No daily limit." } },
    ],
  },
  {
    tone: "pink",
    title: { bn: "ভুল থেকে শেখা", en: "Learning from mistakes" },
    items: [
      { href: "/vault", who: "free", icon: "archive", title: { bn: "ভুলের ভাণ্ডার", en: "Mistake Vault" }, text: { bn: "ভুল আর বাদ দেওয়া প্রশ্ন বিষয় ধরে জমা থাকে।", en: "Wrong and skipped questions are kept, sorted by topic." } },
      { href: "/vault", who: "pro", icon: "repeat", title: { bn: "আয়ত্ত না হওয়া পর্যন্ত আবার", en: "Retry until mastered" }, text: { bn: "পরপর দুবার সঠিক হলে প্রশ্নটি আয়ত্তে।", en: "Two right answers in a row, and a question is mastered." } },
      { href: "/play/cards", who: "free", icon: "layers", title: { bn: "ফ্ল্যাশকার্ড", en: "Flashcards" }, text: { bn: "ভুলে যাওয়া কার্ড কাল ফেরে, জানা কার্ড কয়েক দিন পরে।", en: "What you forget comes back tomorrow, what you know comes back later." } },
      { href: "/play", who: "free", icon: "zap", title: { bn: "ছোট খেলা", en: "Quick games" }, text: { bn: "৬০ সেকেন্ডের রাউন্ড আর জোড়া মেলানো, লাইনে দাঁড়িয়েও।", en: "A 60-second round and a matching game for two spare minutes." } },
    ],
  },
  {
    tone: "lime",
    title: { bn: "লেগে থাকা", en: "Staying with it" },
    items: [
      { href: "/challenge", who: "free", icon: "swords", title: { bn: "বন্ধুকে চ্যালেঞ্জ", en: "Challenge a friend" }, text: { bn: "একই দশটি প্রশ্ন, একটি লিংক। যার যখন সময়, তখন খেলা।", en: "The same ten questions and one link. Everybody plays when there is time." } },
      { href: "/streak", who: "free", icon: "flame", title: { bn: "স্ট্রিক ও ব্যাজ", en: "Streak and badges" }, text: { bn: "একটানা কত দিন পড়ছেন, এই সপ্তাহের ছবি আর আটটি ব্যাজ।", en: "Your days in a row, this week at a glance and eight badges." } },
      { href: "/leaderboard", who: "free", icon: "trophy", title: { bn: "লিডারবোর্ড", en: "Leaderboard" }, text: { bn: "প্রতি সপ্তাহে নতুন শুরু। চাইলে নিজেকে লুকিয়ে রাখা যায়।", en: "A new start every week. You can hide yourself at any time." } },
      { href: "/home", who: "free", icon: "check", title: { bn: "আজকের কাজ", en: "Your work for today" }, text: { bn: "ভুল আর দুর্বল বিষয় দেখে অ্যাপ প্রতিদিন তিন-চারটি কাজ বেছে দেয়।", en: "Each day the app picks three or four jobs from your mistakes and weak subjects." } },
    ],
  },
  {
    tone: "mint",
    title: { bn: "অগ্রগতি", en: "Progress" },
    items: [
      { href: "/progress", who: "free", icon: "chart", title: { bn: "ফলাফল ও বিশ্লেষণ", en: "Results and analysis" }, text: { bn: "নম্বর, শতাংশ, পাস না ফেল, আর প্রতিটি বিষয়ে কেমন হলো।", en: "Score, percentage, pass or fail, and how each subject went." } },
      { href: "/results", who: "free", icon: "check", title: { bn: "সব ফলাফল এক জায়গায়", en: "All results in one place" }, text: { bn: "পরীক্ষার ধরন আর পাস-ফেল দিয়ে ছেঁকে দেখুন।", en: "Filter them by kind of exam and by passed or not." } },
      { href: "/progress", who: "pro", icon: "grid", title: { bn: "আপনার ২০০ নম্বর কোথায় যায়", en: "Where your 200 marks go" }, text: { bn: "আজ পরীক্ষা হলে কত পেতেন, আর দুর্বল টপিকের তালিকা।", en: "What you would get today, and a list of weak topics." } },
      { href: "/progress", who: "pro", icon: "route", title: { bn: "লক্ষ্যে পৌঁছানোর সহজ পথ", en: "The easiest way to a target" }, text: { bn: "চাওয়া নম্বর দিন, অ্যাপ বলবে কোন বিষয়ে কতটা বাড়াতে হবে।", en: "Choose your marks, and the app says where to improve and by how much." } },
      { href: "/progress", who: "pro", icon: "dice", title: { bn: "গেস কোচ", en: "Guess Coach" }, text: { bn: "আন্দাজে উত্তর দিয়ে নম্বর বাড়ছে না কমছে, তার হিসাব।", en: "Measures whether your guesses win or lose marks." } },
    ],
  },
  {
    tone: "lilac",
    title: { bn: "এআই কোচ", en: "AI Coach" },
    items: [
      { href: "/coach", who: "pro", icon: "calendar", title: { bn: "সাত দিনের পরিকল্পনা", en: "A plan for seven days" }, text: { bn: "শেষ ২০টি পরীক্ষা, অভ্যাস আর লক্ষ্য দেখে লেখা।", en: "Written from your last 20 exams, your habits and your goal." } },
      { href: "/coach", who: "pro", icon: "message", title: { bn: "কোচকে জিজ্ঞাসা", en: "Ask the coach" }, text: { bn: "নিজের ফলাফল নিয়ে প্রশ্ন করুন, উত্তর পাবেন আপনার তথ্য থেকে।", en: "Ask about your results and get an answer from your own numbers." } },
      { href: "/progress", who: "pro", icon: "sparkles", title: { bn: "এআই দিয়ে সহজ ব্যাখ্যা", en: "Explain simply with AI" }, text: { bn: "ভুল উত্তরের কারণ, রোজকার উদাহরণ আর যাচাই করা সূত্র।", en: "Why an answer was wrong, an everyday example and checked sources." } },
    ],
  },
];
