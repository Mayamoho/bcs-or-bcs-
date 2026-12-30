// Questions and answers for the FAQ page. No numbers that an admin can change: those are on the
// page with the plans, which reads them from the API.
import type { Lang } from "./i18n";

type Both = Record<Lang, string>;
export type Answer = { q: Both; a: Both };
export type Topic = { title: Both; items: Answer[] };

export const faq: Topic[] = [
  {
    title: { bn: "পরীক্ষা ও মার্কিং", en: "Exam and marking" },
    items: [
      { q: { bn: "পরীক্ষায় নম্বর কীভাবে হিসাব করা হয়?", en: "How is an exam marked?" }, a: { bn: "প্রতিটি সঠিক উত্তরে ১ নম্বর যোগ হয় এবং প্রতিটি ভুল উত্তরে ০.৫ নম্বর কাটা যায়। বাদ দেওয়া প্রশ্নে কোনো নম্বর যোগ বা বিয়োগ হয় না। আসল বিসিএস প্রিলিমিনারিতেও একই নিয়মে নেগেটিভ মার্কিং হয়।", en: "You get 1 mark for each correct answer and lose 0.5 marks for each wrong one. Skipped questions do not change your score. The real BCS preliminary uses the same negative marking." } },
      { q: { bn: "কী কী ধরনের পরীক্ষা দেওয়া যায়?", en: "What types of exams are there?" }, a: { bn: "সময় কম থাকলে সংক্ষিপ্ত পরীক্ষা দিন। পুরো সিলেবাসের প্রস্তুতি যাচাই করতে পূর্ণাঙ্গ মক টেস্ট বা বিসিএস মডেল টেস্ট দিতে পারেন। চাইলে বিষয় ধরে অনুশীলন করুন, বিগত বিসিএসের প্রশ্ন দেখুন, নিজের মতো কুইজ বানান বা বন্ধুকে চ্যালেঞ্জ করুন।", en: "Try a Quick Commute Run for a short test or a Full Mock Exam for a longer one. The BCS 200 Model Test follows the preliminary exam format. You can also practise by subject, work through past exams, build a quiz or challenge friends." } },
      { q: { bn: "পরীক্ষার মাঝখানে ইন্টারনেট চলে গেলে কী হবে?", en: "What happens if my internet disconnects during an exam?" }, a: { bn: "আপনার উত্তরগুলো ফোনে সেভ থাকবে এবং ইন্টারনেট ফিরে এলে নিজে থেকেই সার্ভারে চলে যাবে। টাইমার সার্ভারে চলে, তাই পেজ রিফ্রেশ করলেও সময় ঠিক থাকবে।", en: "Your answers stay saved on the phone and are sent to the server when you are back online. The timer runs on the server, so refreshing the page does not change the time." } },
      { q: { bn: "সময় শেষ হওয়ার আগে জমা না দিলে কী হবে?", en: "What happens if I do not submit before the time is up?" }, a: { bn: "সময় শেষ হলে পরীক্ষাটি স্বয়ংক্রিয়ভাবে জমা হয়ে যায়ে যাবে, অ্যাপ বন্ধ থাকলেও। ওই সময় পর্যন্ত সেভ হওয়া সব উত্তর ধরে ফলাফল তৈরি হবে।", en: "The exam is submitted automatically when the time is up, even if the app is closed. All answers saved until then are counted in your result." } },
      { q: { bn: "পাস মার্ক ৫০% কেন?", en: "Why is the pass mark 50%?" }, a: { bn: "PSC প্রিলিমিনারির কোনো নির্দিষ্ট কাট মার্ক প্রকাশ করে না। প্রস্তুতি যাচাইয়ের সুবিধার জন্য আমরা ৫০% ধরেছি। AI Coach পেজে আপনি নিজের টার্গেট নম্বর সেট করতে পারবেন।", en: "The PSC does not publish a cut mark for the preliminary. We use 50% so that you can judge your preparation. You can set your own target marks on the AI Coach page." } },
      { q: { bn: "উত্তর নিশ্চিত না হলে কি আন্দাজে উত্তর দেব?", en: "Should I guess when I am not sure?" }, a: { bn: "চারটি অপশনের মধ্যে একটি বাদ দিতে পারলে গড়ে লাভ-ক্ষতি সমান থাকে, আর দুটি বাদ দিতে পারলে গড়ে নম্বর বাড়ে। কোনো অপশনই বাদ দিতে না পারলে বাদ দেওয়া ভালো। পরীক্ষায় “আন্দাজে দিচ্ছি” বাটন ব্যবহার করলে Guess Coach দেখাবে, আন্দাজে আপনার লাভ হচ্ছে নাকি ক্ষতি।", en: "If you can rule out one of the four options, you break even on average. If you can rule out two, you gain marks. If you cannot rule out any, it is better to skip. Use the “I'm guessing” button in the exam, and Guess Coach will show whether your guesses help you." } },
    ],
  },
  {
    title: { bn: "প্রশ্নব্যাংক", en: "Question bank" },
    items: [
      { q: { bn: "প্রশ্নগুলো কোথা থেকে নেওয়া হয়েছে?", en: "Where do the questions come from?" }, a: { bn: "৫০টি প্রশ্ন দিয়েছে MARKORA SOLUTIONS। বাকি ৮০০-র বেশি প্রশ্ন ২৭তম থেকে ৫০তম বিসিএস প্রিলিমিনারিতে আসা তথ্যের ওপর তৈরি, আর প্রতিটির সঙ্গে বিসিএসের নম্বর দেওয়া আছে। প্রশ্নের ভাষা ও অপশন আমাদের নিজস্ব, মূল প্রশ্নপত্রের হুবহু কপি নয়।", en: "MARKORA SOLUTIONS supplied 50 questions. The other 800+ are based on facts asked in the 27th to the 50th BCS preliminary, and each one shows the BCS it comes from. The wording and options are our own, not copies of the original question papers." } },
      { q: { bn: "উত্তরগুলো কি যাচাই করা?", en: "Are the answers verified?" }, a: { bn: "প্রায় অর্ধেক প্রশ্নের সঙ্গে রেফারেন্স লিংক আছে, যা দেখে নিজেই মিলিয়ে নিতে পারবেন। বিগত বিসিএসের বাকি প্রশ্নগুলোর উত্তর প্রকাশিত উত্তরমালার সঙ্গে মিলিয়ে দেখা হয়েছে। কোনো ভুল চোখে পড়লে ফলাফল পেজ থেকে “ভুল রিপোর্ট করুন” বাটনে চাপুন। আমাদের টিম প্রশ্নটি যাচাই করবে।", en: "About half of the questions have reference links, so you can check the answers yourself. The answers of the other past BCS questions were compared with published answer keys. If you notice a mistake, tap “Report a problem” on the result page and our team will check the question." } },
      { q: { bn: "কিছু বিসিএস এখানে নেই কেন?", en: "Why are some BCS exams not included?" }, a: { bn: "৩২তম, ৩৯তম, ৪২তম, ৪৮তম ও ৪৯তম ছিল বিশেষ বিসিএস। এগুলোর সিলেবাস সাধারণ বিসিএস থেকে আলাদা হওয়ায় রাখা হয়নি।", en: "The 32nd, 39th, 42nd, 48th and 49th were special BCS exams. They are left out because their syllabus was different from the general BCS." } },
      { q: { bn: "নির্দিষ্ট কোনো প্রশ্ন কীভাবে খুঁজব?", en: "How can I find a specific question?" }, a: { bn: "প্রশ্নব্যাংক পেজের ওপরের সার্চ বক্সে যেকোনো শব্দ, নাম বা সাল লিখুন। যেমন “রবীন্দ্রনাথ” লিখলে তাঁকে নিয়ে সব প্রশ্ন ব্যাখ্যাসহ পেয়ে যাবেন। বানানে ভুল থাকলেও সমস্যা নেই।", en: "Type any word, name or year in the search box at the top of the question bank. For example, search for “Shakespeare” to get all the questions about him with explanations. Small spelling mistakes are not a problem." } },
    ],
  },
  {
    title: { bn: "অনুশীলন ও চ্যালেঞ্জ", en: "Practice and challenge" },
    items: [
      { q: { bn: "ভুলের খাতা কী?", en: "What is the Mistake Vault?" }, a: { bn: "আপনার প্রতিটি পরীক্ষার ভুল ও অনুত্তরিত প্রশ্ন ভুলের খাতায় জমা থাকে। এখান থেকে বিষয় বা টপিক ধরে আবার পরীক্ষা দিতে পারবেন। পরপর দুবার সঠিক উত্তর দিলে প্রশ্নটি আয়ত্ত হয়েছে বলে ধরা হয়। পরে আবার ভুল করলে প্রশ্নটি আবার তালিকায় ফিরে আসে।", en: "Every question you get wrong or skip in an exam is saved in your Mistake Vault. You can retake them by subject or topic. After two correct answers in a row, a question counts as mastered. If you get it wrong again later, it returns to the list." } },
      { q: { bn: "বন্ধুকে কীভাবে চ্যালেঞ্জ করব?", en: "How do I challenge a friend?" }, a: { bn: "“চ্যালেঞ্জ” পেজ থেকে বিষয়, অধ্যায় ও প্রশ্নসংখ্যা বেছে লিংকটি বন্ধুকে পাঠান। দুজনেই একই প্রশ্ন পাবেন এবং ৭ দিনের মধ্যে যেকোনো সময় পরীক্ষা দিতে পারবেন। পরীক্ষা শেষ করলে সবার স্কোর দেখতে পাবেন। পয়েন্ট সমান হলে যে কম সময়ে শেষ করেছে, সে এগিয়ে থাকবে।", en: "Choose how many questions to share and optionally narrow the subject and topics. Send the link to your friend. You get the same questions and can take the exam at any time within 7 days. You can see everyone's score after you finish. If the scores are equal, the faster one is ahead." } },
      { q: { bn: "স্ট্রিক কীভাবে হিসাব হয়?", en: "How does the streak work?" }, a: { bn: "সময় না বেঁধে ১০টি আলাদা প্রশ্নের উত্তর দিলে, একটি পরীক্ষা শেষ করলে, ১০টি ফ্ল্যাশকার্ড দেখলে বা একটি কুইজ খেললে দিনটি স্ট্রিকে যোগ হয়। একদিন বাদ গেলে স্ট্রিক আবার শূন্য থেকে শুরু হয়।", en: "A day is added to your streak when you answer 10 different untimed questions, finish an exam, review 10 flashcards or play a quiz game. If you miss a day, the streak starts again from zero." } },
      { q: { bn: "লিডারবোর্ডের পয়েন্ট কীভাবে হিসাব হয়?", en: "How are leaderboard points calculated?" }, a: { bn: "প্রতিটি প্রশ্নে আপনার সর্বশেষ উত্তরটি ধরা হয়: সঠিক হলে +১, ভুল হলে −০.৫। একই প্রশ্ন বারবার সঠিক করলে পয়েন্ট বাড়ে না, তবে আগের ভুল শুধরে নিলে বাড়ে। প্রতি শনিবার নতুন সপ্তাহের র‍্যাংকিং শুরু হয়।", en: "Your latest answer to each question is counted: +1 if it is correct and −0.5 if it is wrong. Answering the same question correctly again does not add points, but correcting an earlier mistake does. A new weekly ranking starts every Saturday." } },
    ],
  },
  {
    title: { bn: "প্যাকেজ ও পেমেন্ট", en: "Plans and payment" },
    items: [
      { q: { bn: "ফ্রিতে কী কী ব্যবহার করতে পারব?", en: "What can I use for free?" }, a: { bn: "প্রতিদিন নির্দিষ্ট সংখ্যক সংক্ষিপ্ত পরীক্ষা, পূর্ণাঙ্গ মক টেস্ট, দৈনিক অনুশীলন, বিগত বিসিএসের পরীক্ষা, কাস্টম কুইজ, চ্যালেঞ্জ ও ফ্ল্যাশকার্ড ফ্রি। প্রশ্ন সার্চ এবং ব্যাখ্যাসহ প্রশ্নোত্তর পড়ার কোনো লিমিট নেই। দৈনিক লিমিটগুলো প্যাকেজ পেজে দেখতে পাবেন।", en: "You can take timed exams, build quizzes, join challenges and review flashcards. The Plans page lists daily limits. You can search questions and read explanations as often as you like." } },
      { q: { bn: "Pro প্যাকেজে কী কী পাব?", en: "What do I get with Pro?" }, a: { bn: "আনলিমিটেড পরীক্ষা, বিসিএস মডেল টেস্ট, ভুলের খাতা থেকে আবার পরীক্ষা দেওয়ার সুযোগ, ১০০টি পর্যন্ত প্রশ্নের কাস্টম কুইজ, AI Coach এবং দুর্বল টপিকের বিস্তারিত বিশ্লেষণ।", en: "Unlimited exams, the BCS 200 Model Test, exams from your Mistake Vault, custom quizzes with up to 100 questions, AI Coach and a detailed analysis of your weak topics." } },
      { q: { bn: "পেমেন্ট করলে কি সত্যিই টাকা কাটা হবে?", en: "Will I be charged real money?" }, a: { bn: "না। বর্তমান ভার্সনে পেমেন্ট শুধু ডেমো। কোনো টাকা কাটা হয় না এবং কার্ড নম্বর, PIN বা OTP চাওয়া হয় না।", en: "No. In the current version the payment is only a demo. You are not charged, and we never ask for a card number, PIN or OTP." } },
      { q: { bn: "প্যাকেজ কি নিজে থেকে রিনিউ হয়?", en: "Does the plan renew automatically?" }, a: { bn: "না। মেয়াদ শেষ হলে আপনি আবার ফ্রি প্যাকেজে চলে যাবেন। আপনার আগের ফলাফল ও ভুলের খাতার প্রশ্নগুলো থেকে যাবে।", en: "No. When the period ends, you go back to the Free plan. Your earlier results and the questions in your Mistake Vault stay." } },
    ],
  },
  {
    title: { bn: "AI ও ব্যক্তিগত তথ্য", en: "AI and privacy" },
    items: [
      { q: { bn: "AI ব্যাখ্যাগুলো কীভাবে তৈরি হয়?", en: "Who writes the AI explanations?" }, a: { bn: "ব্যাখ্যাগুলো Google Gemini দিয়ে তৈরি। কোনো কারণে Gemini উত্তর না দিলে অ্যাপের নিজস্ব কোচ ব্যাখ্যা দেয়। প্রতিটি ব্যাখ্যার নিচে কোনটি ব্যবহার হয়েছে তা লেখা থাকে। AI-এর ভুল হতে পারে, তাই রেফারেন্স মিলিয়ে নেওয়ার পরামর্শ দিই।", en: "They are written by Google Gemini. If Gemini does not respond, the app's own coach gives the explanation. Each explanation says which one was used. AI can be wrong, so we suggest checking the references." } },
      { q: { bn: "আমার ব্যক্তিগত তথ্য কি AI-এর কাছে যায়?", en: "Is my personal information shared with the AI?" }, a: { bn: "না, আপনার নাম বা ইমেইল পাঠানো হয় না। শুধু প্রশ্ন, আপনার ফলাফলের সংখ্যা এবং AI Coach-কে লেখা প্রশ্নটি পাঠানো হয়। তাই AI Coach-কে প্রশ্ন করার সময় ব্যক্তিগত তথ্য লিখবেন না।", en: "No, your name and email are not sent. Only the question, the figures from your results and what you type to AI Coach are sent, so please do not include personal information in your messages." } },
      { q: { bn: "অন্য ব্যবহারকারীরা আমার কী কী তথ্য দেখতে পাবেন?", en: "What can other users see about me?" }, a: { bn: "লিডারবোর্ড ও চ্যালেঞ্জে আপনার নামের প্রথম অংশ, শেষ নামের একটি অক্ষর এবং পয়েন্ট দেখা যায়। লিডারবোর্ডে আপনার টার্গেট বিসিএসও দেখা যায়। চাইলে যেকোনো সময় লিডারবোর্ড থেকে নিজেকে লুকিয়ে রাখতে পারবেন।", en: "The leaderboard and challenges show your first name, the initial of your last name and your points. The leaderboard also shows your target BCS. You can hide yourself from the leaderboard at any time." } },
      { q: { bn: "এটি কি PSC-র অফিসিয়াল অ্যাপ?", en: "Is this an official PSC app?" }, a: { bn: "না। এটি একটি স্বাধীন অনুশীলন অ্যাপ। বাংলাদেশ সরকারি কর্ম কমিশনের (PSC) সঙ্গে এর কোনো সম্পর্ক নেই।", en: "No. This is an independent practice app. It has no connection with the Bangladesh Public Service Commission (PSC)." } },
      { q: { bn: "পাসওয়ার্ড ভুলে গেলে কী করব?", en: "What should I do if I forget my password?" }, a: { bn: "ইমেইলে পাসওয়ার্ড রিসেট করার সুবিধা এখনো চালু হয়নি, তাই পাসওয়ার্ডটি নিরাপদ জায়গায় লিখে রাখুন। লগইন করা থাকলে প্রোফাইল পেজ থেকে পাসওয়ার্ড পরিবর্তন করতে পারবেন।", en: "Password reset by email is not available yet, so please keep your password in a safe place. While you are logged in, you can change it on your profile page." } },
    ],
  },
];

/** The answers that contain a text, group by group. An empty search returns everything. */
export function findAnswers(search: string, lang: Lang): Topic[] {
  const words = search.trim().toLowerCase();
  if (!words) return faq;
  return faq.map((g) => ({ ...g, items: g.items.filter((x) => `${x.q[lang]} ${x.a[lang]}`.toLowerCase().includes(words)) })).filter((g) => g.items.length > 0);
}
