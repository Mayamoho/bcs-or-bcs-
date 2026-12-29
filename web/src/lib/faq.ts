// Questions and answers for the FAQ page. No numbers that an admin can change: those are on the
// page with the plans, which reads them from the API.
import type { Lang } from "./i18n";

type Both = Record<Lang, string>;
export type Answer = { q: Both; a: Both };
export type Topic = { title: Both; items: Answer[] };

export const faq: Topic[] = [
  {
    title: { bn: "পরীক্ষা ও নম্বর", en: "Exams and marks" },
    items: [
      { q: { bn: "নম্বর কীভাবে গোনা হয়?", en: "How are the marks counted?" }, a: { bn: "ঠিক উত্তরে ১ নম্বর, ভুল উত্তরে আধা নম্বর কাটা, আর খালি রাখলে শূন্য। আসল প্রিলিমিনারির নেগেটিভ মার্কিংও এমন।", en: "A right answer gives 1 mark, a wrong one takes away half a mark, and an empty one counts 0. The real preliminary has the same negative marking." } },
      { q: { bn: "কোন পরীক্ষা কত বড়?", en: "How long is each exam?" }, a: { bn: "কুইক কমিউট রান ৫০ প্রশ্ন ৩০ মিনিট, পূর্ণাঙ্গ মডেল টেস্ট ১০০ প্রশ্ন ৬০ মিনিট, আর বিসিএস ২০০ মডেল টেস্ট আসলের মতো ২০০ প্রশ্ন দুই ঘণ্টা। নিজের কুইজে দৈর্ঘ্য আপনার ইচ্ছামতো।", en: "The Quick Commute Run has 50 questions in 30 minutes, the Full Mock Exam 100 in 60 minutes, and the BCS 200 Model Test 200 in two hours, like the real one. In your own quiz you choose the length." } },
      { q: { bn: "পরীক্ষার মাঝে নেট চলে গেলে কী হবে?", en: "What happens when the network drops during an exam?" }, a: { bn: "উত্তর ফোনে থেকে যায়, নেট এলেই নিজে থেকে জমা হয়। ঘড়ি চলে সার্ভারে, তাই পাতা রিফ্রেশ করলেও সময় বদলায় না।", en: "Your answers stay on the phone and are sent when the network is back. The clock runs on our server, so a refresh does not change the time." } },
      { q: { bn: "সময় শেষ হয়ে গেলে?", en: "What happens when the time is over?" }, a: { bn: "খাতা নিজেই জমা হয়, অ্যাপ বন্ধ থাকলেও। তখন পর্যন্ত যত উত্তর পৌঁছেছে, সব গোনা হয়।", en: "The exam submits itself, even when the app is closed. Every answer that has arrived until then counts." } },
      { q: { bn: "পাস নম্বর ৫০% কেন?", en: "Why is the pass mark 50%?" }, a: { bn: "প্রিলিমিনারির কোনো নির্দিষ্ট পাস নম্বর পিএসসি প্রকাশ করে না। তাই ৫০% শুধু একটি লক্ষ্য। নিজের লক্ষ্য আপনি কোচ পাতায় ঠিক করতে পারেন।", en: "The Public Service Commission publishes no fixed pass mark for the preliminary, so 50% is only a goal. You can set your own target on the Coach page." } },
      { q: { bn: "না জানলে কি আন্দাজে উত্তর দেব?", en: "Should I guess when I do not know the answer?" }, a: { bn: "তিনবারে একবারের বেশি ঠিক হলে লাভ, নইলে ক্ষতি। একটি অপশন বাদ দিতে পারলে লাভ-ক্ষতি সমান, দুটি পারলে লাভ। পরীক্ষায় “অনুমান করছি” চাপলে অ্যাপ হিসাব রাখে, আপনার আন্দাজে লাভ হচ্ছে কি না।", en: "A guess pays off only when it is right more than one time in three. With one option ruled out you break even, with two you gain. Tap “I'm guessing” in the exam, and the app measures whether your guesses win or lose marks." } },
    ],
  },
  {
    title: { bn: "প্রশ্ন", en: "Questions" },
    items: [
      { q: { bn: "প্রশ্নগুলো কোথা থেকে এসেছে?", en: "Where do the questions come from?" }, a: { bn: "৫০টি দিয়েছে মার্কোরা সলিউশনস, কিছু আমাদের নমুনা প্রশ্ন, আর বাকিগুলো ২৭তম থেকে ৫০তম বিসিএসে আসা তথ্যের ওপর আমাদের নিজের ভাষায় লেখা। আসল প্রশ্নপত্রের হুবহু কপি এখানে নেই।", en: "50 were supplied by MARKORA SOLUTIONS, some are our own samples, and the others test facts that the 27th to the 50th BCS asked, in our own words. The app does not contain copies of the original papers." } },
      { q: { bn: "উত্তরগুলো কতটা নির্ভরযোগ্য?", en: "How reliable are the answers?" }, a: { bn: "অনেক প্রশ্নের নিচে সূত্রের লিংক আছে, নিজেই মিলিয়ে দেখতে পারেন। ভুল চোখে পড়লে ফলাফলের পাতায় “সমস্যা জানান” চাপুন, একজন সম্পাদক দেখবেন।", en: "Many questions have links to their sources, so you can check them yourself. If you find a mistake, choose “Report a problem” on the result page, and an editor will look at it." } },
      { q: { bn: "সব বিসিএস নেই কেন?", en: "Why are some BCS exams missing?" }, a: { bn: "শুধু চিকিৎসক বা শিক্ষকদের জন্য নেওয়া বিশেষ বিসিএসগুলো বাদ রাখা হয়েছে, কারণ সেগুলোর সিলেবাস আলাদা।", en: "Special exams for doctors or teachers only are left out, because they had another syllabus." } },
      { q: { bn: "একটি নির্দিষ্ট প্রশ্ন খুঁজব কীভাবে?", en: "How do I find one particular question?" }, a: { bn: "প্রশ্নব্যাংকের ওপরে খোঁজার ঘর আছে। একটি শব্দ, নাম বা টপিক লিখুন। বানানে একটু ভুল থাকলেও প্রশ্নটি পাবেন।", en: "There is a search box at the top of the question bank. Type a word, a name or a topic. Small spelling mistakes are fine." } },
    ],
  },
  {
    title: { bn: "শেখা ও খেলা", en: "Learning and playing" },
    items: [
      { q: { bn: "ভুলের ভাণ্ডার কী?", en: "What is the Mistake Vault?" }, a: { bn: "যে প্রশ্ন ভুল হয় বা খালি থাকে, সেটি ভাণ্ডারে জমা হয়। টানা দুবার ঠিক উত্তর দিলে প্রশ্নটি আয়ত্তে চলে যায়। পরে আবার ভুল হলে আবার ফিরে আসে।", en: "Every question you miss or leave empty is kept there. Two right answers in a row, and it is mastered. If you miss it again later, it comes back." } },
      { q: { bn: "বন্ধুকে চ্যালেঞ্জ করলে কী হয়?", en: "How does a challenge work?" }, a: { bn: "দুজনেই একই দশটি প্রশ্ন পান, আর যার যখন সময় হয় তখন খেলেন। নিজের খেলা শেষ না হওয়া পর্যন্ত অন্যের পয়েন্ট দেখা যায় না। পয়েন্ট সমান হলে যে দ্রুত শেষ করেছে সে এগিয়ে। লিংকটি এক সপ্তাহ খোলা থাকে।", en: "Everybody gets the same ten questions and plays when there is time. You see the scores of others only after your own exam. With equal points the faster one is ahead. The link stays open for a week." } },
      { q: { bn: "স্ট্রিক কীভাবে বাড়ে?", en: "What keeps my streak alive?" }, a: { bn: "দিনে একটি পরীক্ষা বা সেট, দশটি ফ্ল্যাশকার্ড, বা একটি ছোট খেলা শেষ করলেই দিনটি গোনা হয়। দিন শেষ হয় ঢাকার সময় রাত ১২টায়।", en: "One finished exam or set, ten flashcards or one quick game a day. The day ends at midnight in Dhaka." } },
      { q: { bn: "লিডারবোর্ডের পয়েন্ট কীভাবে হয়?", en: "How do points on the leaderboard work?" }, a: { bn: "প্রতিটি প্রশ্নে শুধু আপনার শেষ উত্তরটি গোনা হয়। তাই জানা প্রশ্ন বারবার করে পয়েন্ট বাড়ে না, কিন্তু ভুল শুধরালে বাড়ে। প্রতি শনিবার নতুন সপ্তাহ শুরু হয়।", en: "For each question only your latest answer counts. Repeating what you know brings nothing, correcting a mistake does. A new week starts every Saturday." } },
    ],
  },
  {
    title: { bn: "প্ল্যান ও পেমেন্ট", en: "Plans and payment" },
    items: [
      { q: { bn: "ফ্রিতে কী কী পাব?", en: "What is free?" }, a: { bn: "প্রতিদিন কমিউট রান, একটি পূর্ণাঙ্গ মডেল টেস্ট, ছোট সেট, আগের বিসিএস, চ্যালেঞ্জ আর ফ্ল্যাশকার্ড। প্রশ্ন খোঁজা ও উত্তরসহ পড়ার কোনো সীমা নেই। ঠিক সংখ্যাগুলো প্ল্যান পাতায় আছে।", en: "Every day some commute runs, a full mock, short sets, past BCS practice, challenges and flashcards. Searching and reading with answers has no limit. The Plans page shows the exact numbers." } },
      { q: { bn: "প্রো নিলে বাড়তি কী পাব?", en: "What does Pro add?" }, a: { bn: "সীমাহীন পরীক্ষা, বিসিএস ২০০ মডেল টেস্ট, ভুলের ভাণ্ডার থেকে আবার পরীক্ষা, লম্বা কুইজ, এআই কোচ আর দুর্বল টপিকের বিশ্লেষণ।", en: "Unlimited exams, the BCS 200 Model Test, retries from the Mistake Vault, longer quizzes, the AI Coach and the analysis of your weak topics." } },
      { q: { bn: "এখানে কি সত্যিকারের টাকা কাটে?", en: "Do I pay with real money?" }, a: { bn: "না। এই সংস্করণে পেমেন্ট শুধু পরীক্ষামূলক। কার্ড নম্বর, পিন বা ওটিপি কখনো চাওয়া হয় না।", en: "No. In this version the payment is only simulated. We never ask for a card number, PIN or OTP." } },
      { q: { bn: "প্ল্যান কি নিজে থেকে নবায়ন হয়?", en: "Does a plan renew by itself?" }, a: { bn: "না। মেয়াদ শেষ হলে আপনি আবার ফ্রি প্ল্যানে চলে যান। আপনার ফলাফল আর ভুলের ভাণ্ডার থেকে যায়।", en: "No. When it ends, you are on the Free plan again. Your results and your vault stay." } },
    ],
  },
  {
    title: { bn: "এআই ও আপনার তথ্য", en: "AI and your data" },
    items: [
      { q: { bn: "এআই ব্যাখ্যা কে লেখে?", en: "Who writes the AI explanations?" }, a: { bn: "গুগলের জেমিনি, আর সেটি সাড়া না দিলে অ্যাপের নিজস্ব কোচ। কে লিখেছে তা প্রতিটি উত্তরের নিচে লেখা থাকে। এআই ভুল করতে পারে, তাই সূত্র মিলিয়ে দেখুন।", en: "Google Gemini, or the built-in coach when Gemini does not answer. Each answer says who wrote it. AI can make mistakes, so please check the sources." } },
      { q: { bn: "এআই-কে আমার কোন তথ্য পাঠানো হয়?", en: "What does the AI learn about me?" }, a: { bn: "প্রশ্ন, আপনার ফলাফলের সংখ্যা আর কোচকে লেখা কথা। নাম বা ইমেইল কখনো নয়। কোচকে লেখার সময় ব্যক্তিগত কিছু লিখবেন না।", en: "The question, the numbers of your results, and what you type to the coach. Never your name or email. Please leave personal details out of your messages to the coach." } },
      { q: { bn: "অন্যরা আমার কী দেখতে পান?", en: "What do others see of me?" }, a: { bn: "লিডারবোর্ড আর চ্যালেঞ্জে শুধু নামের প্রথম অংশ ও একটি অক্ষর, কত নম্বর বিসিএস দেবেন আর আপনার পয়েন্ট। লিডারবোর্ড থেকে নিজেকে যেকোনো সময় লুকাতে পারেন।", en: "On the leaderboard and in challenges only your first name with an initial, your target BCS and your points. You can hide from the leaderboard at any time." } },
      { q: { bn: "এটি কি পিএসসির অ্যাপ?", en: "Is this an app of the PSC?" }, a: { bn: "না। এটি একটি স্বাধীন অনুশীলনের অ্যাপ। বাংলাদেশ সরকারি কর্ম কমিশনের সঙ্গে এর কোনো সম্পর্ক নেই।", en: "No. It is an independent practice app and not connected with the Bangladesh Public Service Commission." } },
      { q: { bn: "পাসওয়ার্ড ভুলে গেলে?", en: "What if I forget my password?" }, a: { bn: "ইমেইলে নতুন পাসওয়ার্ড পাঠানোর ব্যবস্থা এখনো নেই। তাই পাসওয়ার্ডটি নিরাপদ জায়গায় লিখে রাখুন। লগ ইন থাকা অবস্থায় “আমি” পাতায় সেটি বদলানো যায়।", en: "We cannot send a new one by email yet, so please keep it in a safe place. While you are logged in, you can change it on the page “Me”." } },
    ],
  },
];

/** The answers that contain a text, group by group. An empty search returns everything. */
export function findAnswers(search: string, lang: Lang): Topic[] {
  const words = search.trim().toLowerCase();
  if (!words) return faq;
  return faq.map((g) => ({ ...g, items: g.items.filter((x) => `${x.q[lang]} ${x.a[lang]}`.toLowerCase().includes(words)) })).filter((g) => g.items.length > 0);
}
