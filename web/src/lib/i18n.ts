"use client";
// All words of the learner screens in English and Bangla.
import { useSyncExternalStore } from "react";
import { day } from "./dates";
import type { Mode } from "./types";

export type Lang = "en" | "bn";

const en = {
  // navigation
  home: "Home", vault: "Vault", progress: "Progress", coach: "Coach", me: "Me", admin: "Admin", login: "Log in", register: "Create account", logout: "Log out", pricing: "Plans",
  // general
  loading: "Loading", waking: "The free server is waking up. This can take up to a minute.", retry: "Try again", cancel: "Cancel", close: "Close", save: "Save", saved: "Saved", next: "Next", prev: "Previous", back: "Back", closeBox: "Close window", noPage: "This page does not exist", noPageText: "The address may be old or have a typing mistake.", toStart: "To the first page",
  offline: "No connection", of: "of", questions: "questions", minutes: "min", marks: "marks", goPro: "See Pro plans", free: "Free", pro: "Pro", page: "Page", all: "All",
  // home
  hello: "Hello, {name}", target: "Preparing for the {n} BCS", start: "Start", continue: "Continue exam", running: "This exam is still running.", unlimited: "Unlimited", leftToday: "{n} left today", noneLeft: "Used up for today. Resets at midnight.", proOnly: "Part of Pro",
  quickPitch: "Made for one hand and a moving bus.", mockPitch: "The real length, spread by the official syllabus.", practicePitch: "A mini exam of ten questions, in every subject or just one.", vaultPitch: "Only questions you missed before.",
  anySubject: "All subjects", subject: "Subject", vaultWaiting: "{n} waiting in your vault", lastExams: "Your last exams", noExams: "No exam yet. Your first Quick Commute Run is waiting above.", streak: "{n}-day streak",
  // exam
  left: "left", mark: "Mark for review", marked: "Marked", guess: "I'm guessing", clear: "Clear answer", palette: "All questions", submit: "Submit exam", keep: "Keep working", leaveAsk: "Leave the exam?", leaveText: "The clock keeps running. Your answers are saved, and you can go on from Home until the time is over.", leaveMini: "This exam is not stored. Your answers will be lost.", leave: "Leave", submitAsk: "Submit this exam?", submitText: "No answer: {left}. Marked for review: {marked}. You cannot change answers after this.",
  answered: "answered", notAnswered: "no answer", current: "current", stSaved: "Saved", stSaving: "Saving", stOffline: "Offline. Answers are kept on this phone.", timeUp: "Time is up. Sending your answers.", sendFail: "Your answers are safe on this phone. We keep trying to send them.", examGone: "This exam was not found.",
  // result
  result: "Result", passed: "Passed", failed: "Not passed", passMark: "Pass mark {n}%", correct: "Correct", wrong: "Wrong", skipped: "Skipped", bySubject: "By subject", byTopic: "Weakest topics", saved14: "{n} questions went to your Mistake Vault", review: "Review answers", showWrong: "Wrong and skipped", showAll: "All questions", yourAnswer: "Your answer", rightAnswer: "Correct answer", noAnswer: "You left this empty",
  explain: "Explain simply with AI", explaining: "Thinking", summary: "In short", whyCorrect: "Why it is right", whyWrong: "What went wrong", example: "Everyday example", tip: "Remember it", byGemini: "Written by Google Gemini. AI can make mistakes, so check the sources.", byCoach: "Written by the built-in coach.",
  report: "Report a problem", reportWhy: "What is wrong with this question?", r_wrong_answer: "The marked answer is wrong", r_typo: "Spelling mistake", r_outdated: "Out of date", r_unclear: "Unclear", reportNote: "Details (optional)", send: "Send report", thanks: "Thank you. An editor will check it.", autoSent: "Time ran out, so the exam was submitted for you.", sample: "Sample question",
  // guess coach
  guessCoach: "Guess Coach", gNone: "Tap \"I'm guessing\" in an exam when you are not sure. After five guesses you will see here whether guessing pays off for you.", gNet: "Your {n} guesses changed your score by {m}.", gKeep: "Keep guessing when you can remove at least one option.", gNarrow: "Guess only when two options are left.", gSkip: "Leave a question empty unless you can remove two options.", gWithout: "Without them you would have {n}.", gSure: "Sure answers right", gGuess: "Guesses right", gEven: "Guessing pays off above {n}%.",
  // vault
  vaultTitle: "Mistake Vault", vaultIntro: "Every question you miss comes here. Answer it correctly {n} times in a row and it is mastered.", waiting: "Waiting", mastered: "Mastered", retryNow: "Retry vault", vaultEmpty: "Nothing here. Take an exam, and the questions you miss will appear.", masteredEmpty: "No mastered questions yet.", missed: "missed {n}×", lockVault: "Free keeps your mistakes. Pro lets you retry them until they stick.",
  // progress
  average: "Average", best: "Best", exams: "Exams", scoreNote: "Vault retries do not count towards average, best and chart, because you have seen those questions before.", trend: "Score over time", accuracy: "{n}% right", lockProgress: "Pro shows where you lose marks, the easiest way to your target, weak topics and whether your guesses pay off.", history: "All exams", pass: "pass mark", noData: "Finish an exam to see your progress.",
  // coach
  coachTitle: "AI Coach", coachIntro: "The coach reads your last 20 exams, your habits and your goal. Then it writes a plan for the next seven days.", makePlan: "Write my plan", newPlan: "Update my plan", weak: "Work on this first", strong: "Your strong side", plan7: "Seven days", day: "Day {n}", tactic: "Exam tactic", lockCoach: "Pro gives you a personal plan for your exam date, answers to your questions, and simple explanations for every question you miss.", needData: "Answer at least 10 questions first. Then the coach has something to work with.", takeExam: "Take an exam",
  // account
  name: "Name", email: "Email", password: "Password", newPassword: "New password", currentPassword: "Current password", bcs: "Target BCS", profile: "Profile", subscription: "Subscription", freePlan: "You are on the Free plan.", proUntil: "Pro until {d}", extend: "Extend Pro", period: "{a} to {b}", payments: "Payments", changePw: "Change password", pwChanged: "Password changed. Other devices were logged out.", pwRule: "8 or more characters with a letter and a number.", haveAccount: "Already have an account?", noAccount: "New here?", welcomeBack: "Welcome back", joinTitle: "Start practising", language: "Language",
  // pricing and checkout
  pricingTitle: "Pick the time you need", pricingIntro: "One payment. No automatic renewal.", days: "{n} days", popular: "Covers a whole prelim season", choose: "Choose", freeCol: "Free", proCol: "Pro", perDay: "about {n} taka a day",
  checkout: "Checkout", testNote: "This is a test checkout. No money moves, and you will never be asked for a card number, PIN or OTP.", method: "Pay with", code: "Partner code (optional)", apply: "Apply", listPrice: "Price", discount: "Discount", total: "Total", toPay: "Go to payment", payTitle: "Test payment", payPick: "Choose what the payment provider should answer:", pay: "Pay {n} taka", payFail: "Let it fail", payCancel: "Cancel payment", okTitle: "You are Pro", okText: "Everything is unlocked until {d}.", failTitle: "The payment did not go through", failText: "Nothing was charged. You can try again.", startMock: "Go to your exams",
  // first page
  heroTitle: "Your BCS, on the way to work", heroText: "Practise on the bus or the metro, see your real score with negative marking, and meet your mistakes again until you master them.", startFree: "Start free", tryOne: "Try one. Tap a bubble.",
  plusOne: "Right: +1 mark", minusHalf: "Wrong: −0.5 marks", simply: "Explained simply", nextQ: "Next question", yourScore: "Your score: {n}", keepScore: "Keep my score", watch: "Watch the live walkthrough", newHere: "New here? The live walkthrough shows everything in two minutes.",
  tryTitle: "Try it now, without an account", miniTitle: "Mini exam", miniText: "Ten questions, one from each subject, in five minutes. With real negative marking, the question palette, Mark for Review and a marked answer sheet at the end.", miniStart: "Try a mini exam", miniAgain: "Ten other questions", miniMissed: "You missed {n}. With a free account they wait in your Mistake Vault until you master them.", miniPerfect: "All ten right. Now try 50 questions in 30 minutes.",
  guessTitle: "Should you guess?", guessText: "Cross out the options that you know are wrong.", crossOut: "Cross out option {l}", guessOdds: "Chance of a right guess: 1 in {n}", guessMean: "{m} marks per guess on average", guess0: "Blind guessing loses marks. Leave the question empty.", guess1: "You neither win nor lose. Rule out one more.", guess2: "Now guess. It pays off in the long run.", guess3: "That is no guess any more. Take it.",
  walkTitle: "Live walkthrough", walkText: "The whole app in under two minutes: a visitor, a Free learner, a Pro learner and an admin. Choose a part to jump to it.",
  w1: "Without an account", w1t: "Questions and a mini exam on the first page", w2: "Free learner", w2t: "Quick practice, a commute run, the result and the vault by topic", w3: "Pro learner", w3t: "Full mock, AI with sources, flashcards, all 200 marks, the way to a target, and the coach", w4: "Admin", w4t: "Questions, users, results, rules and prices",
  f1: "One bus ride, 50 questions", f1t: "A Quick Commute Run takes 30 minutes. Everything you tap is within reach of one thumb, and answers stay on your phone when the network drops.",
  f2: "A clock you can trust", f2t: "The timer runs on our server. Refresh the page or lock the phone: the time left stays right, and the exam submits itself at the end.",
  f3: "Mistakes come back", f3t: "Every wrong or skipped question goes to your Mistake Vault. Answer it correctly twice in a row and it is mastered.",
  f4: "Know when to guess", f4t: "A wrong answer costs half a mark. Guess Coach measures whether your own guesses win or lose marks.",
  f5: "Explained the way a friend would", f5t: "The AI Coach explains a missed question with an everyday example, in Bangla or English, and plans your next seven days.",
  footer: "Independent practice app. Not connected with the Bangladesh Public Service Commission.",
  // vault by topic
  shelvesTitle: "Your mistakes by topic", shelvesHint: "Open a subject. Each topic is a small set that you can retry on its own.", vaultDone: "{a} of {b} mastered", retryN: "Retry {n}", retryMix: "Retry a mix of {n}", seeQuestions: "See the questions", wrongN: "{n} wrong", skippedN: "{n} skipped", waitingN: "{n} waiting", allMastered: "All mastered",
  setsTitle: "Picked for you", set_stubborn: "Stubborn", set_stubborn_t: "Missed three times or more", set_almost: "Almost there", set_almost_t: "One right answer to go", set_skipped: "Left empty", set_skipped_t: "You never dared to answer", set_old: "Getting rusty", set_old_t: "Not seen for a week", set_saved: "Marked for review", set_saved_t: "Marked by you in an exam",
  showAnswer: "Show the answer", unsave: "Remove mark", savedEmpty: "Tap “Mark for review” in an exam. The question is then kept here, also when your answer was right.", runningOther: "A vault retry is still running. Finish it first.", emptySet: "Nothing here right now.",
  markNote: "After the exam you find it in your vault under “Marked for review”.", guessNote: "We count this guess. The result shows whether guessing pays off for you.",
  // sources
  sources: "Sources: check and read more", sourcesNote: "Our team chose and checked these pages. They do not come from the AI.", searchMore: "Search on {p}",
  // result
  wonLost: "Where your marks went", rightPlus: "{n} right", wrongMinus: "{n} wrong", emptyZero: "{n} empty", ifEmpty: "Your wrong answers took away {n} marks. With those left empty you would have {m}.", noLoss: "No marks lost to wrong answers. Well done.", tempo: "{m} minutes, {s} seconds a question. The real exam gives you {r}.",
  sortLost: "Most marks lost", sortSyllabus: "Syllabus order", inReal: "{n} marks in the real exam", gotMarks: "{a} of {b} marks", biggestLoss: "Most marks got away in {s}: {n}.", allRight: "Every answer was right.", before: "earlier {n}%", wasBefore: "Average of your earlier exams: {n}%", seeMistakes: "Mistakes: {n}", practise: "Practise this", practiseTopic: "Practise", openVault: "Open in the vault", lostHere: "{n} marks lost", topicsHere: "Topics in this subject",
  legendRight: "Right", legendWrong: "Wrong", legendEmpty: "Empty", legendBefore: "Your earlier average", weakIntro: "Sorted by the marks they cost, so one unlucky question does not come first.", noWeak: "No weak topic in this exam.",
  markedTitle: "Marked for review", markedText: "You marked {n}. {r} of them were right. All are kept in your vault.", markedNone: "You marked nothing. Tap “Mark for review” when you want to see a question again.", showMarked: "Marked", showGuessed: "Guessed", allSubjects: "All subjects",
  // progress
  ifToday: "If the exam were today", outOf: "of 200", range: "Most likely between {a} and {b}", rangeNote: "From your last 20 exams, weighted like the official syllabus.", rangeSome: "{n} of 10 subjects are known so far, the others count as zero.", rideAsk: "How much did you get in your last model test, out of 200?", simpleNote: "Twice your average. Pro weights every subject like the official syllabus.", yourStation: "You are at", nextStation: "{n} marks to your target.", goalStation: "Your target", lineNote: "Each station of metro line 6 stands for 10 marks. About 120 is often called safe. That is an estimate of coaching centres, not a number of the PSC.", arrived: "You have reached your target.", allStations: "All stations",
  numbers: "Your numbers", answeredQ: "Questions answered", hours: "Hours of practice", lost: "Lost to wrong answers", pace: "Seconds per question", streakDays: "Days in a row", paceOk: "real exam: {n}",
  calendar: "Your study calendar", calendarText: "{n} days with an exam in the last twelve weeks.", dayInfo: "{d}: {n} questions, {m} minutes", dayNone: "{d}: no exam", less: "less", more: "more",
  planner: "Your target, and the way there", plannerText: "Choose the marks you want in the real exam. Below you see the easiest way to get them.",
  stakeTitle: "Where your 200 marks go", stakeText: "The real exam has 200 marks. If you sat it today, you would get about {a} and lose about {b}.", untested: "Not practised yet",
  topicMap: "Which topics to study next", topicMapText: "Sorted by your own answers. Begin with the red group.", topicsEarly: "No topic is clearly weak so far. With each exam this list says more.", met: "{a} of {b} right", moreTopics: "Show all {n}", fewTopics: "Show fewer",
  whyGuess: "Why guessing matters", whyGuessText: "A wrong answer costs half a mark, a right one brings a whole mark. Blind guessing loses. As soon as you can rule out two options, guessing wins. In 200 questions this can decide between pass and fail.",
  labUnsure: "Questions you are not sure about", labRule: "Options you can rule out", labResult: "Expected result of these guesses", labVerdict0: "Leave them empty.", labVerdict1: "No gain, no loss.", labVerdict2: "Guess. It pays off.", yourGuesses: "Your own guesses",
  // coach
  today: "Today", missionsTitle: "Your work for today", missionsDone: "{a} of {b} done", m_vault: "Retry {n} mistakes: {s}", m_vault_t: "Mistakes first. They are the marks you can win back fastest.", m_practice: "10 questions: {s}", m_practice_t: "This subject costs you the most marks.", m_practice_new: "One from each subject. After that we know what you need.", m_run: "One Quick Commute Run", m_run_t: "50 questions in 30 minutes, for speed.", m_mock: "Friday: one Full Mock", m_mock_t: "100 questions in one sitting.", doneToday: "Done", allDone: "Everything done for today. Rest is part of the plan.",
  weekPlan: "Your seven days", planMade: "Made on {d}", tick: "Done", dayDone: "{a} of 7 days done", shelfTitle: "Your reading table", shelfText: "Your numbers, how to study the subject, and books and free pages for it.", freeLinks: "Free pages", books: "Books", examDay: "On the exam day",
  // home
  goodMorning: "Good morning, {name}", goodNoon: "Good afternoon, {name}", goodEvening: "Good evening, {name}", saying: "Saying of the day", mixOf: "From all ten subjects, by their official marks",
  onRoute: "Your journey", seeProgress: "See your progress", nextStop: "Next stop: {s}", rideText: "Every right answer takes you further.",
  // free and Pro compared
  c_basic: "Score, subject results and answer review", c_vault: "Retry your Mistake Vault", c_deep: "Lost marks by subject, target planner, weak topics, Guess Coach", c_ai: "Personal AI plan, Ask the coach, AI explanations", yes: "Included", no: "Not included", perDayN: "{n} a day", freeDaily: "Free, every day",
  theme: "Switch between light and dark",
  // progress in plain words
  unknownMarks: "{n} more marks are in subjects you have not practised yet.", oneSquare: "Each square is one mark of the real exam.", getL: "You get it", loseL: "You lose it", openL: "Not practised yet", youGet: "You get {n}", youLose: "You lose {n}",
  startHere: "Start here: most marks to win", wantMarks: "Marks I want", routeNow: "Today you would get about {a}. You need {b} more.", routeReached: "Today you would get about {a}. That is enough for this target, so choose a higher one.", routeTitle: "The easiest way", routeText: "Out of 10 questions in a subject, get this many right:", nowTen: "now {n} of 10",
  goalTen: "{n} of 10", plusMarks: "+{n} marks", oneMore: "{s}: one more right", oneLess: "{s}: one fewer right", otherSubjects: "Change the other subjects", makes: "With this plan you get about {n} of 200.", tooHigh: "Even with 9 of 10 right in every subject you would get about {n}.",
  saveTarget: "Save as my target", targetSaved: "Saved. The coach now plans for {n} marks.", g_weak: "Study these first", g_weak_t: "Fewer than half of your answers were right.", g_fair: "Practise these more", g_fair_t: "Half to three quarters of your answers were right.", g_strong: "You know these",
  g_strong_t: "Three quarters or more were right. Repeat them now and then.", g_new: "Too early to say", g_new_t: "You have met only one or two questions of these topics.",
  // past BCS
  pastTitle: "Past BCS questions", pastPitch: "Facts that real BCS exams asked.", pastIntro: "{n} facts that the {a} to the {b} BCS asked. We wrote each question, its options and its explanation in our own words, and checked the facts with sources.", bcsTag: "{n} BCS", pastTagNote: "The {n} BCS asked this fact. The wording is ours.", pastMix: "A mix of all exams", pastByExam: "One exam at a time",
  pastRight: "{a} of {b} right so far", asCards: "As flashcards", pastRunning: "A past BCS set is still running. Finish it first.",
  // quick practice
  pastNav: "Past BCS", morePractice: "More ways to practise", rapidShort: "Right or wrong? One minute.", matchShort: "Questions and answers against the clock.",
  play: "Quick practice", playIntro: "For two spare minutes in a queue or on the bus. Your scores and averages stay as they are.", cardsTitle: "Flashcards", cardsText: "Read, think, turn the card. What you forget comes back tomorrow, what you know comes back later.", rapidTitle: "60-second round", rapidText: "You see a question and one answer. Right or wrong? As many as you can in one minute.", matchTitle: "Match the pairs",
  matchText: "Connect each question with its answer. Three boards against the clock.", dueN: "{n} cards are waiting today", dueNone: "No old cards today. Learn some new ones.", boxesTitle: "Your five boxes", boxesText: "Each time you know a card it moves one box to the right and stays away longer. When you forget it, it goes back to the first box.", afterDays: "after {n} days", afterDay: "the next day",
  deckMix: "Mixed cards", deckMistakes: "From my mistakes", deckPast: "From past BCS exams", knew: "I knew it", forgot: "Not yet", backTomorrow: "This card comes back tomorrow.", backIn: "This card comes back in {n} days.",
  cardKeys: "Space turns the card. Arrow left: not yet. Arrow right: I knew it.", cardSwipe: "Or swipe: right if you knew it, left if not.", deckDone: "You knew {a} of {b} cards.", deckDoneText: "The others come back tomorrow, until they stick.", moreCards: "More cards", deckEmpty: "No cards here right now.", quit: "Stop",
  isIt: "Is this the right answer?", sayYes: "Right", sayNo: "Wrong", startClock: "Start the clock", gameRule: "+1 for each right call, −0.5 for a wrong one, as in the exam.", points: "{n} points", rapidSum: "{a} right, {b} wrong",
  inARow: "{n} in a row", bestHere: "Best on this device: {n}", newBest: "A new best!", playAgain: "Play again", lookAgain: "Look at these once more", board: "Board {a} of {b}", matchHow: "Tap a question, then its answer.",
  matchDone: "All pairs found in {s} seconds", wrongTries: "Wrong tries: {n}", bestTime: "Best on this device: {n} seconds", gameEmpty: "Not enough questions for a game right now. Finish your running exam first.", allPlay: "All quick practice",
  // coach: goal, findings, questions
  goalTitle: "Your goal", goalText: "The coach plans with these three things. You can change them at any time.", examDate: "Exam date", examDateHint: "Leave it empty until the PSC names a date.", dailyMinutes: "Minutes a day", dailyHint: "15 to 600", targetScore: "Marks I want",
  targetHint: "40 to 200. About 120 is often called safe.", daysLeft: "{n} days left", examToday: "The exam is today. Good luck!", goalChanged: "Saved. Update your plan, so it fits the new goal.", findingsTitle: "What your answers say about you", findingsText: "From your last 20 exams. What costs you the most comes first.", lv_good: "Good",
  lv_watch: "Watch this", lv_bad: "Costs you marks", howTo: "How to study it", weakTopics: "Topics to begin with", gainNote: "10% more right answers here bring about {n} marks.", dayMinutes: "{n} minutes", openCards: "Open cards",
  askTitle: "Ask the coach", askText: "The coach knows your results, your habits and your goal. Google Gemini may answer, so leave out personal details.", askLabel: "Your question", askSend: "Ask", ask1: "What should I do today?", ask2: "Which subject comes first?", ask3: "Should I guess more?",
  ask4: "How do I stop forgetting facts?", ask5: "How do I get faster?", m_cards: "{n} flashcards", m_cards_t: "{n} old cards are waiting for you.", m_cards_new: "Two minutes that keep facts in your head.", f6: "Flashcards and past exams", f6t: "Turn a card in the queue, play a 60-second round, or practise the facts that the 38th to 50th BCS asked.",
  c_cards: "Flashcards", c_rounds: "Quick games",
};
type Words = typeof en;

const bn: Words = {
  home: "হোম", vault: "ভাণ্ডার", progress: "অগ্রগতি", coach: "কোচ", me: "আমি", admin: "অ্যাডমিন", login: "লগ ইন", register: "অ্যাকাউন্ট খুলুন", logout: "লগ আউট", pricing: "প্ল্যান",
  loading: "লোড হচ্ছে", waking: "ফ্রি সার্ভারটি চালু হচ্ছে। এক মিনিট পর্যন্ত লাগতে পারে।", retry: "আবার চেষ্টা করুন", cancel: "বাতিল", close: "বন্ধ করুন", save: "সংরক্ষণ", saved: "সংরক্ষিত", next: "পরের", prev: "আগের", back: "ফিরে যান", closeBox: "জানালা বন্ধ করুন", noPage: "এই পাতাটি নেই", noPageText: "ঠিকানাটি পুরোনো হতে পারে, বা লিখতে ভুল হয়েছে।", toStart: "প্রথম পাতায় যান",
  offline: "ইন্টারনেট নেই", of: "/", questions: "প্রশ্ন", minutes: "মিনিট", marks: "নম্বর", goPro: "প্রো প্ল্যান দেখুন", free: "ফ্রি", pro: "প্রো", page: "পৃষ্ঠা", all: "সব",
  hello: "হ্যালো, {name}", target: "প্রস্তুতি: {n} বিসিএস", start: "শুরু করুন", continue: "পরীক্ষা চালিয়ে যান", running: "এই পরীক্ষাটি এখনো চলছে।", unlimited: "সীমাহীন", leftToday: "আজ বাকি {n}টি", noneLeft: "আজকের সীমা শেষ। রাত ১২টায় আবার চালু হবে।", proOnly: "প্রো-তে আছে",
  quickPitch: "এক হাতে, চলন্ত বাসে দেওয়ার মতো করে বানানো।", mockPitch: "আসল পরীক্ষার দৈর্ঘ্য, সিলেবাসের নম্বর অনুযায়ী ভাগ করা।", practicePitch: "দশ প্রশ্নের মিনি পরীক্ষা, সব বিষয়ে বা একটি বিষয়ে।", vaultPitch: "শুধু আগে ভুল করা প্রশ্ন।",
  anySubject: "সব বিষয়", subject: "বিষয়", vaultWaiting: "ভাণ্ডারে অপেক্ষায় {n}টি প্রশ্ন", lastExams: "আপনার শেষ পরীক্ষাগুলো", noExams: "এখনো কোনো পরীক্ষা দেননি। ওপরের কুইক কমিউট রান দিয়ে শুরু করুন।", streak: "টানা {n} দিন",
  left: "বাকি", mark: "পরে দেখব", marked: "চিহ্নিত", guess: "অনুমান করছি", clear: "উত্তর মুছুন", palette: "সব প্রশ্ন", submit: "জমা দিন", keep: "আরও কাজ করি", leaveAsk: "পরীক্ষা ছেড়ে যাবেন?", leaveText: "ঘড়ি চলতেই থাকবে। আপনার উত্তরগুলো সংরক্ষিত আছে, সময় শেষ হওয়ার আগে হোম থেকে আবার চালিয়ে যেতে পারবেন।", leaveMini: "এই পরীক্ষাটি সংরক্ষণ করা হয় না। উত্তরগুলো হারিয়ে যাবে।", leave: "ছেড়ে যান", submitAsk: "পরীক্ষা জমা দেবেন?", submitText: "{left}টি প্রশ্নের উত্তর নেই এবং {marked}টি পরে দেখার জন্য চিহ্নিত। জমার পর উত্তর বদলানো যাবে না।",
  answered: "উত্তর দেওয়া", notAnswered: "উত্তর নেই", current: "এখনকার", stSaved: "সংরক্ষিত", stSaving: "সংরক্ষণ হচ্ছে", stOffline: "ইন্টারনেট নেই। উত্তর এই ফোনে রাখা আছে।", timeUp: "সময় শেষ। আপনার উত্তর পাঠানো হচ্ছে।", sendFail: "উত্তরগুলো এই ফোনে নিরাপদ আছে। পাঠানোর চেষ্টা চলছে।", examGone: "পরীক্ষাটি পাওয়া যায়নি।",
  result: "ফলাফল", passed: "উত্তীর্ণ", failed: "উত্তীর্ণ হননি", passMark: "পাস নম্বর {n}%", correct: "সঠিক", wrong: "ভুল", skipped: "ফাঁকা", bySubject: "বিষয় অনুযায়ী", byTopic: "দুর্বল টপিক", saved14: "{n}টি প্রশ্ন ভুলের ভাণ্ডারে গেছে", review: "উত্তর দেখুন", showWrong: "ভুল ও ফাঁকা", showAll: "সব প্রশ্ন", yourAnswer: "আপনার উত্তর", rightAnswer: "সঠিক উত্তর", noAnswer: "আপনি এটি ফাঁকা রেখেছেন",
  explain: "এআই দিয়ে সহজে বুঝুন", explaining: "ভাবছি", summary: "এক কথায়", whyCorrect: "কেন এটি ঠিক", whyWrong: "কোথায় ভুল হলো", example: "দৈনন্দিন উদাহরণ", tip: "মনে রাখুন", byGemini: "লিখেছে গুগল জেমিনাই। এআই ভুল করতে পারে, তাই সূত্র মিলিয়ে নিন।", byCoach: "লিখেছে অ্যাপের নিজস্ব কোচ।",
  report: "সমস্যা জানান", reportWhy: "প্রশ্নটিতে কী সমস্যা?", r_wrong_answer: "দেওয়া উত্তরটি ভুল", r_typo: "বানান ভুল", r_outdated: "তথ্য পুরোনো", r_unclear: "অস্পষ্ট", reportNote: "বিস্তারিত (ঐচ্ছিক)", send: "পাঠান", thanks: "ধন্যবাদ। একজন সম্পাদক দেখবেন।", autoSent: "সময় শেষ হওয়ায় পরীক্ষাটি নিজে থেকে জমা হয়েছে।", sample: "নমুনা প্রশ্ন",
  guessCoach: "অনুমান কোচ", gNone: "নিশ্চিত না হলে পরীক্ষায় ‘অনুমান করছি’ চাপুন। পাঁচটি অনুমানের পর এখানে দেখবেন, অনুমানে আপনার লাভ হচ্ছে কি না।", gNet: "আপনার {n}টি অনুমানে নম্বর বদলেছে {m}।", gKeep: "অন্তত একটি অপশন বাদ দিতে পারলে অনুমান চালিয়ে যান।", gNarrow: "দুটি অপশন বাকি থাকলেই অনুমান করুন।", gSkip: "দুটি অপশন বাদ দিতে না পারলে ফাঁকা রাখুন।", gWithout: "অনুমান ছাড়া আপনার নম্বর হতো {n}।", gSure: "নিশ্চিত উত্তরে সঠিক", gGuess: "অনুমানে সঠিক", gEven: "{n}%-এর বেশি মিললে অনুমানে লাভ।",
  vaultTitle: "ভুলের ভাণ্ডার", vaultIntro: "যে প্রশ্ন ভুল হয় বা ফাঁকা থাকে, তা এখানে আসে। টানা {n} বার ঠিক করলে সেটি আয়ত্তে।", waiting: "অপেক্ষায়", mastered: "আয়ত্তে", retryNow: "আবার দিন", vaultEmpty: "এখানে কিছু নেই। পরীক্ষা দিন, ভুল প্রশ্নগুলো এখানে আসবে।", masteredEmpty: "এখনো কোনো প্রশ্ন আয়ত্তে আসেনি।", missed: "{n} বার ভুল", lockVault: "ফ্রি প্ল্যান আপনার ভুলগুলো জমা রাখে। প্রো-তে সেগুলো আবার দেওয়া যায়, যতক্ষণ না আয়ত্তে আসে।",
  average: "গড়", best: "সেরা", exams: "পরীক্ষা", scoreNote: "ভুলের ভাণ্ডারের পরীক্ষা গড়, সেরা ও চার্টে ধরা হয় না, কারণ প্রশ্নগুলো আপনি আগেই দেখেছেন।", trend: "সময়ের সঙ্গে স্কোর", accuracy: "{n}% সঠিক", lockProgress: "প্রো-তে দেখবেন কোথায় নম্বর হারাচ্ছেন, লক্ষ্যে যাওয়ার সবচেয়ে সহজ পথ, দুর্বল টপিক এবং অনুমানে লাভ হচ্ছে কি না।", history: "সব পরীক্ষা", pass: "পাস নম্বর", noData: "অগ্রগতি দেখতে একটি পরীক্ষা শেষ করুন।",
  coachTitle: "এআই কোচ", coachIntro: "কোচ আপনার শেষ ২০টি পরীক্ষা, অভ্যাস ও লক্ষ্য দেখে আগামী সাত দিনের পরিকল্পনা লেখে।", makePlan: "আমার পরিকল্পনা লিখুন", newPlan: "পরিকল্পনা হালনাগাদ করুন", weak: "আগে এগুলো ধরুন", strong: "আপনার শক্তির জায়গা", plan7: "সাত দিন", day: "দিন {n}", tactic: "পরীক্ষার কৌশল", lockCoach: "প্রো-তে পাবেন পরীক্ষার তারিখ ধরে নিজের পরিকল্পনা, আপনার প্রশ্নের উত্তর এবং প্রতিটি ভুল প্রশ্নের সহজ ব্যাখ্যা।", needData: "আগে অন্তত ১০টি প্রশ্নের উত্তর দিন। তাহলে কোচ কাজ করার মতো তথ্য পাবে।", takeExam: "পরীক্ষা দিন",
  name: "নাম", email: "ইমেইল", password: "পাসওয়ার্ড", newPassword: "নতুন পাসওয়ার্ড", currentPassword: "এখনকার পাসওয়ার্ড", bcs: "লক্ষ্য বিসিএস", profile: "প্রোফাইল", subscription: "সাবস্ক্রিপশন", freePlan: "আপনি ফ্রি প্ল্যানে আছেন।", proUntil: "প্রো চলবে {d} পর্যন্ত", extend: "মেয়াদ বাড়ান", period: "{a} থেকে {b}", payments: "পেমেন্ট", changePw: "পাসওয়ার্ড বদলান", pwChanged: "পাসওয়ার্ড বদলেছে। অন্য ডিভাইসগুলো লগ আউট হয়েছে।", pwRule: "কমপক্ষে ৮ অক্ষর, অন্তত একটি বর্ণ ও একটি সংখ্যা।", haveAccount: "অ্যাকাউন্ট আছে?", noAccount: "নতুন এসেছেন?", welcomeBack: "আবার স্বাগতম", joinTitle: "অনুশীলন শুরু করুন", language: "ভাষা",
  pricingTitle: "যতদিন দরকার, ততদিন নিন", pricingIntro: "একবারই পেমেন্ট। নিজে থেকে নবায়ন হয় না।", days: "{n} দিন", popular: "পুরো প্রিলি মৌসুম জুড়ে", choose: "বেছে নিন", freeCol: "ফ্রি", proCol: "প্রো", perDay: "দিনে প্রায় {n} টাকা",
  checkout: "চেকআউট", testNote: "এটি পরীক্ষামূলক চেকআউট। কোনো টাকা কাটে না, আর কার্ড নম্বর, পিন বা ওটিপি কখনো চাওয়া হবে না।", method: "পেমেন্টের মাধ্যম", code: "পার্টনার কোড (ঐচ্ছিক)", apply: "প্রয়োগ", listPrice: "মূল্য", discount: "ছাড়", total: "মোট", toPay: "পেমেন্টে যান", payTitle: "পরীক্ষামূলক পেমেন্ট", payPick: "পেমেন্ট সেবা কী উত্তর দেবে, বেছে নিন:", pay: "{n} টাকা দিন", payFail: "ব্যর্থ হোক", payCancel: "পেমেন্ট বাতিল", okTitle: "আপনি এখন প্রো", okText: "{d} পর্যন্ত সবকিছু খোলা।", failTitle: "পেমেন্ট সম্পন্ন হয়নি", failText: "কোনো টাকা কাটেনি। আবার চেষ্টা করতে পারেন।", startMock: "পরীক্ষায় যান",
  heroTitle: "পথে যেতে যেতেই বিসিএস প্রস্তুতি", heroText: "বাসে বা মেট্রোতে বসেই অনুশীলন করুন, নেগেটিভ মার্কিংসহ আসল স্কোর দেখুন, আর ভুলগুলো আয়ত্তে না আসা পর্যন্ত বারবার ফিরে পান।", startFree: "ফ্রি শুরু করুন", tryOne: "একটি চেষ্টা করুন। বৃত্তে চাপুন।",
  plusOne: "ঠিক: +১ নম্বর", minusHalf: "ভুল: −০.৫ নম্বর", simply: "সহজ ব্যাখ্যা", nextQ: "পরের প্রশ্ন", yourScore: "আপনার স্কোর: {n}", keepScore: "স্কোর জমা রাখুন", watch: "লাইভ ওয়াকথ্রু দেখুন", newHere: "নতুন এসেছেন? লাইভ ওয়াকথ্রুতে দুই মিনিটে সব দেখে নিন।",
  tryTitle: "অ্যাকাউন্ট ছাড়াই এখনই চেষ্টা করুন", miniTitle: "মিনি পরীক্ষা", miniText: "দশ বিষয় থেকে একটি করে দশটি প্রশ্ন, সময় পাঁচ মিনিট। আসল নেগেটিভ মার্কিং, প্রশ্নের তালিকা, পরে দেখার চিহ্ন, আর শেষে মূল্যায়ন করা উত্তরপত্র।", miniStart: "মিনি পরীক্ষা দিন", miniAgain: "অন্য দশটি প্রশ্ন", miniMissed: "{n}টি প্রশ্ন ভুল বা ফাঁকা ছিল। ফ্রি অ্যাকাউন্ট থাকলে আয়ত্তে না আসা পর্যন্ত এগুলো আপনার ভুলের ভাণ্ডারে থাকে।", miniPerfect: "দশটিই ঠিক। এবার ৩০ মিনিটে ৫০টি প্রশ্ন চেষ্টা করুন।",
  guessTitle: "অনুমান করবেন কি?", guessText: "যে অপশনগুলো ভুল বলে জানেন, সেগুলো কেটে দিন।", crossOut: "{l} অপশন কেটে দিন", guessOdds: "অনুমান ঠিক হওয়ার সম্ভাবনা: {n} বারে ১ বার", guessMean: "প্রতি অনুমানে গড়ে {m} নম্বর", guess0: "আন্দাজে উত্তর দিলে নম্বর কমে। প্রশ্নটি ফাঁকা রাখুন।", guess1: "লাভও নেই, ক্ষতিও নেই। আরেকটি অপশন বাদ দিন।", guess2: "এবার অনুমান করুন। শেষ পর্যন্ত এতে লাভ হয়।", guess3: "এটি আর অনুমান নয়। উত্তর দিন।",
  walkTitle: "লাইভ ওয়াকথ্রু", walkText: "দুই মিনিটেরও কম সময়ে পুরো অ্যাপ: ভিজিটর, ফ্রি শিক্ষার্থী, প্রো শিক্ষার্থী ও অ্যাডমিন। যে অংশ দেখতে চান, সেটি বেছে নিন।",
  w1: "অ্যাকাউন্ট ছাড়া", w1t: "প্রথম পাতায় প্রশ্ন ও মিনি পরীক্ষা", w2: "ফ্রি শিক্ষার্থী", w2t: "ঝটপট অনুশীলন, কুইক কমিউট রান, ফলাফল ও টপিক অনুযায়ী ভুলের ভাণ্ডার", w3: "প্রো শিক্ষার্থী", w3t: "মডেল টেস্ট, সূত্রসহ এআই, ফ্ল্যাশকার্ড, ২০০ নম্বরের হিসাব, লক্ষ্যের পথ ও কোচ", w4: "অ্যাডমিন", w4t: "প্রশ্ন, ব্যবহারকারী, ফলাফল, নিয়ম ও দাম",
  f1: "এক বাসযাত্রায় ৫০টি প্রশ্ন", f1t: "কুইক কমিউট রান ৩০ মিনিটের। সব বোতাম এক আঙুলের নাগালে, আর নেটওয়ার্ক চলে গেলেও উত্তর ফোনে থাকে।",
  f2: "ভরসা করার মতো ঘড়ি", f2t: "সময় চলে আমাদের সার্ভারে। পেজ রিফ্রেশ করুন বা ফোন লক করুন, বাকি সময় ঠিকই থাকে। সময় শেষে পরীক্ষা নিজেই জমা হয়।",
  f3: "ভুলগুলো ফিরে আসে", f3t: "ভুল বা ফাঁকা রাখা প্রতিটি প্রশ্ন ভুলের ভাণ্ডারে যায়। টানা দুইবার ঠিক করলে সেটি আয়ত্তে।",
  f4: "কখন অনুমান করবেন, জানুন", f4t: "ভুল উত্তরে আধা নম্বর কাটে। অনুমান কোচ হিসাব করে দেখায়, আপনার অনুমানে নম্বর বাড়ছে না কমছে।",
  f5: "বন্ধুর মতো সহজ ব্যাখ্যা", f5t: "এআই কোচ দৈনন্দিন উদাহরণ দিয়ে ভুল প্রশ্ন বুঝিয়ে দেয়, বাংলা বা ইংরেজিতে, আর আগামী সাত দিনের পরিকল্পনা করে।",
  footer: "স্বাধীন অনুশীলন অ্যাপ। বাংলাদেশ সরকারি কর্ম কমিশনের সঙ্গে সম্পর্কিত নয়।",
  shelvesTitle: "টপিক অনুযায়ী আপনার ভুল", shelvesHint: "একটি বিষয় খুলুন। প্রতিটি টপিক একটি ছোট সেট, আলাদা করে আবার দেওয়া যায়।", vaultDone: "{b}টির মধ্যে {a}টি আয়ত্তে", retryN: "{n}টি আবার দিন", retryMix: "মিশ্র {n}টি আবার দিন", seeQuestions: "প্রশ্নগুলো দেখুন", wrongN: "{n}টি ভুল", skippedN: "{n}টি ফাঁকা", waitingN: "{n}টি বাকি", allMastered: "সব আয়ত্তে",
  setsTitle: "আপনার জন্য বাছাই করা", set_stubborn: "নাছোড়বান্দা", set_stubborn_t: "তিন বা তার বেশি বার ভুল", set_almost: "আর এক ধাপ", set_almost_t: "আর একবার ঠিক হলেই আয়ত্তে", set_skipped: "ফাঁকা রাখা", set_skipped_t: "যেগুলোর উত্তর দেননি", set_old: "মরচে ধরছে", set_old_t: "এক সপ্তাহ ধরে দেখেননি", set_saved: "চিহ্নিত প্রশ্ন", set_saved_t: "পরীক্ষায় ‘পরে দেখব’ দেওয়া",
  showAnswer: "উত্তর দেখুন", unsave: "চিহ্ন সরান", savedEmpty: "পরীক্ষায় ‘পরে দেখব’ চাপুন। প্রশ্নটি এখানে জমা থাকবে, উত্তর ঠিক হলেও।", runningOther: "ভাণ্ডারের একটি পরীক্ষা এখনো চলছে। আগে সেটি শেষ করুন।", emptySet: "এখন এখানে কিছু নেই।",
  markNote: "পরীক্ষার পর ভাণ্ডারের ‘চিহ্নিত প্রশ্ন’ অংশে এটি পাবেন।", guessNote: "অনুমানটি গোনা হচ্ছে। ফলাফলে দেখবেন, অনুমানে আপনার লাভ না ক্ষতি।",
  sources: "সূত্র: মিলিয়ে দেখুন, বিস্তারিত পড়ুন", sourcesNote: "এই পাতাগুলো আমাদের দল বেছে যাচাই করেছে, এআই দেয়নি।", searchMore: "{p}-তে খুঁজুন",
  wonLost: "আপনার নম্বর কোথায় গেল", rightPlus: "{n}টি ঠিক", wrongMinus: "{n}টি ভুল", emptyZero: "{n}টি ফাঁকা", ifEmpty: "ভুল উত্তরে কাটা গেছে {n} নম্বর। ওগুলো ফাঁকা রাখলে পেতেন {m}।", noLoss: "ভুল উত্তরে কোনো নম্বর কাটেনি। দারুণ!", tempo: "সময় লেগেছে {m} মিনিট, প্রতি প্রশ্নে {s} সেকেন্ড। আসল পরীক্ষায় পাবেন {r} সেকেন্ড।",
  sortLost: "বেশি হারানো আগে", sortSyllabus: "সিলেবাসের ক্রম", inReal: "আসল পরীক্ষায় {n} নম্বর", gotMarks: "{b}-এ {a} নম্বর", biggestLoss: "সবচেয়ে বেশি নম্বর গেছে {s} থেকে: {n}।", allRight: "সব উত্তর ঠিক হয়েছে।", before: "আগে {n}%", wasBefore: "আগের পরীক্ষাগুলোর গড়: {n}%", seeMistakes: "ভুল দেখুন: {n}টি", practise: "এটি অনুশীলন করুন", practiseTopic: "অনুশীলন", openVault: "ভাণ্ডারে খুলুন", lostHere: "{n} নম্বর হাতছাড়া", topicsHere: "এই বিষয়ের টপিক",
  legendRight: "ঠিক", legendWrong: "ভুল", legendEmpty: "ফাঁকা", legendBefore: "আপনার আগের গড়", weakIntro: "যে টপিকে বেশি নম্বর গেছে, সেটি আগে। তাই একটিমাত্র ভুল প্রশ্ন সবার ওপরে আসে না।", noWeak: "এই পরীক্ষায় কোনো দুর্বল টপিক নেই।",
  markedTitle: "পরে দেখার জন্য চিহ্নিত", markedText: "আপনি {n}টি চিহ্নিত করেছেন, এর মধ্যে {r}টি ঠিক ছিল। সবগুলো ভাণ্ডারে জমা আছে।", markedNone: "কোনো প্রশ্ন চিহ্নিত করেননি। আবার দেখতে চাইলে পরীক্ষায় ‘পরে দেখব’ চাপুন।", showMarked: "চিহ্নিত", showGuessed: "অনুমান", allSubjects: "সব বিষয়",
  ifToday: "আজ পরীক্ষা হলে", outOf: "২০০-এর মধ্যে", range: "সম্ভবত {a} থেকে {b}-এর মধ্যে", rangeNote: "শেষ ২০টি পরীক্ষা থেকে, আসল সিলেবাসের নম্বর ধরে।", rangeSome: "১০টির মধ্যে {n}টি বিষয় জানা গেছে, বাকিগুলো শূন্য ধরা হয়েছে।", rideAsk: "শেষ মডেল টেস্টে ২০০-তে কত পেয়েছিলেন?", simpleNote: "আপনার গড়ের দ্বিগুণ। প্রো-তে প্রতিটি বিষয় আসল সিলেবাসের নম্বর ধরে হিসাব হয়।", yourStation: "আপনি এখন", nextStation: "লক্ষ্য পর্যন্ত আর {n} নম্বর।", goalStation: "আপনার লক্ষ্য", lineNote: "মেট্রোরেল লাইন ৬-এর প্রতিটি স্টেশন মানে ১০ নম্বর। প্রায় ১২০-কে অনেকে নিরাপদ বলেন। এটি কোচিং সেন্টারের অনুমান, পিএসসির দেওয়া নম্বর নয়।", arrived: "আপনি লক্ষ্যে পৌঁছে গেছেন।", allStations: "সব স্টেশন",
  numbers: "এক নজরে", answeredQ: "প্রশ্নের উত্তর", hours: "ঘণ্টা অনুশীলন", lost: "ভুল উত্তরে কাটা নম্বর", pace: "প্রতি প্রশ্নে সেকেন্ড", streakDays: "টানা দিন", paceOk: "আসল পরীক্ষায় {n}",
  calendar: "পড়ার দিনপঞ্জি", calendarText: "গত বারো সপ্তাহে {n} দিন পরীক্ষা দিয়েছেন।", dayInfo: "{d}: {n}টি প্রশ্ন, {m} মিনিট", dayNone: "{d}: পরীক্ষা নেই", less: "কম", more: "বেশি",
  planner: "আপনার লক্ষ্য, আর সেখানে যাওয়ার পথ", plannerText: "আসল পরীক্ষায় কত নম্বর চান, বেছে নিন। সবচেয়ে সহজ পথটি নিচে দেখবেন।",
  stakeTitle: "আপনার ২০০ নম্বর কোথায় যায়", stakeText: "আসল পরীক্ষায় ২০০ নম্বর। আজ পরীক্ষা দিলে পেতেন প্রায় {a}, হারাতেন প্রায় {b}।", untested: "এখনো অনুশীলন করেননি",
  topicMap: "কোন টপিক আগে পড়বেন", topicMapText: "আপনার নিজের উত্তর দেখে সাজানো। লাল দল থেকে শুরু করুন।", topicsEarly: "এখনো কোনো টপিক স্পষ্টভাবে দুর্বল নয়। যত পরীক্ষা দেবেন, তালিকাটি তত নির্ভুল হবে।", met: "{b}টির মধ্যে {a}টি ঠিক", moreTopics: "সব {n}টি দেখুন", fewTopics: "কম দেখুন",
  whyGuess: "অনুমান কেন গুরুত্বপূর্ণ", whyGuessText: "ভুল উত্তরে আধা নম্বর কাটে, ঠিক উত্তরে পুরো এক নম্বর। না বুঝে আন্দাজ করলে ক্ষতি। কিন্তু দুটি অপশন বাদ দিতে পারলেই অনুমানে লাভ। ২০০ প্রশ্নে এটুকুই পাস-ফেলের পার্থক্য গড়ে দিতে পারে।",
  labUnsure: "যতগুলো প্রশ্নে আপনি নিশ্চিত নন", labRule: "যতটি অপশন বাদ দিতে পারেন", labResult: "এসব অনুমানে সম্ভাব্য ফল", labVerdict0: "ফাঁকা রাখুন।", labVerdict1: "লাভও নেই, ক্ষতিও নেই।", labVerdict2: "অনুমান করুন, লাভ হবে।", yourGuesses: "আপনার নিজের অনুমান",
  today: "আজ", missionsTitle: "আজকের কাজ", missionsDone: "{b}টির মধ্যে {a}টি শেষ", m_vault: "{n}টি ভুল আবার দিন: {s}", m_vault_t: "ভুল আগে। এখান থেকেই সবচেয়ে দ্রুত নম্বর ফেরত আসে।", m_practice: "১০টি প্রশ্ন: {s}", m_practice_t: "এই বিষয়েই সবচেয়ে বেশি নম্বর যাচ্ছে।", m_practice_new: "প্রতিটি বিষয় থেকে একটি করে। তারপর জানব, আপনার কী দরকার।", m_run: "একটি কুইক কমিউট রান", m_run_t: "৩০ মিনিটে ৫০টি প্রশ্ন, গতি বাড়ানোর জন্য।", m_mock: "শুক্রবার: একটি পূর্ণাঙ্গ মডেল টেস্ট", m_mock_t: "একটানা ১০০টি প্রশ্ন।", doneToday: "শেষ", allDone: "আজকের সব কাজ শেষ। বিশ্রামও পরিকল্পনার অংশ।",
  weekPlan: "আপনার সাত দিন", planMade: "{d} তারিখে তৈরি", tick: "শেষ", dayDone: "৭ দিনের মধ্যে {a} দিন শেষ", shelfTitle: "আপনার পড়ার টেবিল", shelfText: "আপনার হিসাব, বিষয়টি কীভাবে পড়বেন, আর তার জন্য বই ও ফ্রি পাতা।", freeLinks: "ফ্রি পাতা", books: "বই", examDay: "পরীক্ষার দিন",
  goodMorning: "শুভ সকাল, {name}", goodNoon: "শুভ অপরাহ্ন, {name}", goodEvening: "শুভ সন্ধ্যা, {name}", saying: "আজকের প্রবাদ", mixOf: "দশ বিষয় থেকেই, সিলেবাসের নম্বর অনুযায়ী",
  onRoute: "আপনার যাত্রা", seeProgress: "অগ্রগতি দেখুন", nextStop: "পরের স্টেশন: {s}", rideText: "প্রতিটি ঠিক উত্তরে এক ধাপ এগোবেন।",
  c_basic: "স্কোর, বিষয়ভিত্তিক ফল ও উত্তর দেখা", c_vault: "ভুলের ভাণ্ডার আবার দেওয়া", c_deep: "কোথায় নম্বর হারাচ্ছেন, লক্ষ্যের পথ, দুর্বল টপিক, অনুমান কোচ", c_ai: "নিজের এআই পরিকল্পনা, কোচকে প্রশ্ন, এআই ব্যাখ্যা", yes: "আছে", no: "নেই", perDayN: "দিনে {n}টি", freeDaily: "প্রতিদিন, একদম ফ্রি",
  theme: "লাইট বা ডার্ক মোড",
  unknownMarks: "আরও {n} নম্বর এমন বিষয়ে, যা এখনো অনুশীলন করেননি।", oneSquare: "প্রতিটি ঘর আসল পরীক্ষার একটি নম্বর।", getL: "পাবেন", loseL: "হারাবেন", openL: "এখনো অনুশীলন করেননি", youGet: "পাবেন {n}", youLose: "হারাবেন {n}",
  startHere: "এখান থেকে শুরু করুন: সবচেয়ে বেশি লাভ", wantMarks: "যত নম্বর চাই", routeNow: "আজ পেতেন প্রায় {a}। আরও {b} নম্বর চাই।", routeReached: "আজই পেতেন প্রায় {a}। এই লক্ষ্যের জন্য এটুকুই যথেষ্ট, তাই আরও বড় লক্ষ্য নিন।", routeTitle: "সবচেয়ে সহজ পথ", routeText: "একটি বিষয়ের ১০টি প্রশ্নে এতগুলো ঠিক করুন:", nowTen: "এখন ১০টিতে {n}টি",
  goalTen: "১০টিতে {n}টি", plusMarks: "+{n} নম্বর", oneMore: "{s}: একটি বেশি ঠিক", oneLess: "{s}: একটি কম ঠিক", otherSubjects: "অন্য বিষয়গুলো বদলান", makes: "এভাবে পারলে ২০০-তে পাবেন প্রায় {n}।", tooHigh: "প্রতিটি বিষয়ে ১০টিতে ৯টি ঠিক করলেও পাবেন প্রায় {n}।",
  saveTarget: "এটিই আমার লক্ষ্য", targetSaved: "জমা হয়েছে। কোচ এখন {n} নম্বর ধরে পরিকল্পনা করবে।", g_weak: "আগে এগুলো পড়ুন", g_weak_t: "অর্ধেকের কম উত্তর ঠিক হয়েছে।", g_fair: "এগুলো আরও অনুশীলন করুন", g_fair_t: "অর্ধেক থেকে চার ভাগের তিন ভাগ উত্তর ঠিক।", g_strong: "এগুলো আপনি পারেন",
  g_strong_t: "চার ভাগের তিন ভাগ বা তার বেশি ঠিক। মাঝে মাঝে ঝালিয়ে নিন।", g_new: "এখনো বলা যাচ্ছে না", g_new_t: "এসব টপিকের মাত্র একটি বা দুটি প্রশ্ন পেয়েছেন।",
  pastTitle: "আগের বিসিএসের প্রশ্ন", pastPitch: "আসল বিসিএসে আসা তথ্য থেকে প্রশ্ন।", pastIntro: "{a} থেকে {b} বিসিএসে আসা {n}টি তথ্য। প্রতিটি প্রশ্ন, অপশন ও ব্যাখ্যা আমাদের নিজের ভাষায় লেখা, আর তথ্যগুলো সূত্র মিলিয়ে দেখা।", bcsTag: "{n} বিসিএস", pastTagNote: "তথ্যটি {n} বিসিএসে এসেছিল। প্রশ্নের ভাষা আমাদের।", pastMix: "সব পরীক্ষা মিলিয়ে", pastByExam: "একটি করে পরীক্ষা",
  pastRight: "{b}টির মধ্যে {a}টি ঠিক হয়েছে", asCards: "ফ্ল্যাশকার্ডে দেখুন", pastRunning: "আগের বিসিএসের একটি সেট এখনো চলছে। আগে সেটি শেষ করুন।",
  pastNav: "আগের বিসিএস", morePractice: "আরও যেভাবে অনুশীলন করবেন", rapidShort: "ঠিক না ভুল? সময় এক মিনিট।", matchShort: "ঘড়ি ধরে প্রশ্ন আর উত্তর মেলান।",
  play: "ঝটপট অনুশীলন", playIntro: "লাইনে বা বাসে হাতে দুই মিনিট থাকলে। স্কোর ও গড়ে এর কোনো প্রভাব পড়ে না।", cardsTitle: "ফ্ল্যাশকার্ড", cardsText: "পড়ুন, ভাবুন, কার্ড ওল্টান। যা ভুলে যান তা কালই ফেরে, যা জানেন তা পরে।", rapidTitle: "৬০ সেকেন্ডের রাউন্ড", rapidText: "একটি প্রশ্ন আর একটি উত্তর দেখবেন। ঠিক না ভুল? এক মিনিটে যত বেশি পারেন।", matchTitle: "জোড়া মেলান",
  matchText: "প্রতিটি প্রশ্নের সঙ্গে তার উত্তর মেলান। ঘড়ি ধরে তিনটি বোর্ড।", dueN: "আজ {n}টি কার্ড অপেক্ষায়", dueNone: "আজ পুরোনো কার্ড নেই। নতুন কিছু শিখুন।", boxesTitle: "আপনার পাঁচটি বাক্স", boxesText: "কার্ডের উত্তর জানলে সেটি এক বাক্স ডানে যায় এবং আরও দেরিতে ফেরে। ভুলে গেলে আবার প্রথম বাক্সে।", afterDays: "{n} দিন পর", afterDay: "পরদিন",
  deckMix: "মিশ্র কার্ড", deckMistakes: "আমার ভুল থেকে", deckPast: "আগের বিসিএস থেকে", knew: "জানতাম", forgot: "জানতাম না", backTomorrow: "কার্ডটি কাল আবার আসবে।", backIn: "কার্ডটি {n} দিন পর আবার আসবে।",
  cardKeys: "স্পেস চাপলে কার্ড ওল্টায়। বাঁ তীর: জানতাম না। ডান তীর: জানতাম।", cardSwipe: "অথবা টানুন: জানলে ডানে, না জানলে বাঁয়ে।", deckDone: "{b}টি কার্ডের মধ্যে {a}টি জানতেন।", deckDoneText: "বাকিগুলো কাল আবার আসবে, মনে গেঁথে যাওয়া পর্যন্ত।", moreCards: "আরও কার্ড", deckEmpty: "এখন এখানে কোনো কার্ড নেই।", quit: "থামুন",
  isIt: "এটি কি সঠিক উত্তর?", sayYes: "ঠিক", sayNo: "ভুল", startClock: "ঘড়ি চালু করুন", gameRule: "ঠিক বললে +১, ভুল বললে −০.৫, পরীক্ষার মতোই।", points: "{n} পয়েন্ট", rapidSum: "{a}টি ঠিক, {b}টি ভুল",
  inARow: "টানা {n}টি", bestHere: "এই ডিভাইসে সেরা: {n}", newBest: "নতুন রেকর্ড!", playAgain: "আবার খেলুন", lookAgain: "এগুলো আরেকবার দেখুন", board: "বোর্ড {b}-এর {a}", matchHow: "একটি প্রশ্নে চাপুন, তারপর তার উত্তরে।",
  matchDone: "সব জোড়া মিলেছে {s} সেকেন্ডে", wrongTries: "{n} বার ভুল", bestTime: "এই ডিভাইসে সেরা: {n} সেকেন্ড", gameEmpty: "এখন খেলার মতো প্রশ্ন নেই। আগে চলমান পরীক্ষাটি শেষ করুন।", allPlay: "সব ঝটপট অনুশীলন",
  goalTitle: "আপনার লক্ষ্য", goalText: "কোচ এই তিনটি তথ্য ধরে পরিকল্পনা করে। যেকোনো সময় বদলাতে পারেন।", examDate: "পরীক্ষার তারিখ", examDateHint: "পিএসসি তারিখ না জানানো পর্যন্ত ফাঁকা রাখুন।", dailyMinutes: "দিনে কত মিনিট", dailyHint: "১৫ থেকে ৬০০", targetScore: "যত নম্বর চাই",
  targetHint: "৪০ থেকে ২০০। প্রায় ১২০-কে অনেকে নিরাপদ বলেন।", daysLeft: "আর {n} দিন", examToday: "আজই পরীক্ষা। শুভকামনা!", goalChanged: "জমা হয়েছে। নতুন লক্ষ্যের সঙ্গে মেলাতে পরিকল্পনাটি হালনাগাদ করুন।", findingsTitle: "আপনার উত্তরগুলো যা বলছে", findingsText: "শেষ ২০টি পরীক্ষা থেকে। যেটিতে ক্ষতি বেশি, সেটি আগে।", lv_good: "ভালো",
  lv_watch: "খেয়াল রাখুন", lv_bad: "নম্বর যাচ্ছে", howTo: "যেভাবে পড়বেন", weakTopics: "যে টপিক দিয়ে শুরু করবেন", gainNote: "এখানে ১০% বেশি ঠিক হলে প্রায় {n} নম্বর বাড়ে।", dayMinutes: "{n} মিনিট", openCards: "কার্ড খুলুন",
  askTitle: "কোচকে জিজ্ঞেস করুন", askText: "কোচ আপনার ফলাফল, অভ্যাস ও লক্ষ্য জানে। উত্তর গুগল জেমিনাই দিতে পারে, তাই ব্যক্তিগত তথ্য লিখবেন না।", askLabel: "আপনার প্রশ্ন", askSend: "জিজ্ঞেস করুন", ask1: "আজ আমি কী করব?", ask2: "কোন বিষয় আগে ধরব?", ask3: "আমি কি আরও অনুমান করব?",
  ask4: "পড়া মনে রাখব কীভাবে?", ask5: "গতি বাড়াব কীভাবে?", m_cards: "{n}টি ফ্ল্যাশকার্ড", m_cards_t: "{n}টি পুরোনো কার্ড আপনার অপেক্ষায়।", m_cards_new: "দুই মিনিটে তথ্যগুলো মাথায় গেঁথে নিন।", f6: "ফ্ল্যাশকার্ড ও আগের পরীক্ষা", f6t: "লাইনে দাঁড়িয়ে কার্ড ওল্টান, ৬০ সেকেন্ডের রাউন্ড খেলুন, অথবা ৩৮তম থেকে ৫০তম বিসিএসে আসা তথ্য অনুশীলন করুন।",
  c_cards: "ফ্ল্যাশকার্ড", c_rounds: "ঝটপট খেলা",
};
export const dictionaries = { en, bn }; // exported for the test that compares both

// Exam names have a fixed Bangla version. In English the admin's title is used.
const modesBn: Record<Mode, string> = { full_mock: "পূর্ণাঙ্গ মডেল টেস্ট", quick_run: "কুইক কমিউট রান", daily_practice: "ডেইলি প্র্যাকটিস", past_bcs: "আগের বিসিএস", vault_retry: "ভুলের ভাণ্ডার" };
const modesEn: Record<Mode, string> = { full_mock: "Full Mock Exam", quick_run: "Quick Commute Run", daily_practice: "Daily Practice", past_bcs: "Past BCS Practice", vault_retry: "Mistake Vault" };

const STORAGE = "bcs-lang";
const listeners = new Set<() => void>(); // components that show words
let memory: Lang | null = null; // used when the browser blocks storage

/** The chosen language. Bangla until the learner picks English. */
function current(): Lang {
  try {
    return localStorage.getItem(STORAGE) === "en" ? "en" : "bn";
  } catch {
    return memory ?? "bn";
  }
}

/** Changes the language of the whole app and remembers it on this device. */
export function setLang(lang: Lang) {
  memory = lang;
  try {
    localStorage.setItem(STORAGE, lang);
  } catch {
    // storage is blocked; the choice lasts until the page closes
  }
  document.documentElement.lang = lang; // screen readers pick the right voice
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Fills {placeholders} in a sentence. */
export const fill = (text: string, values: Record<string, string | number> = {}) => text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ""));

const ordinals = new Intl.PluralRules("en", { type: "ordinal" });

/** Everything a component needs to show words, numbers and dates. */
export function useText() {
  const lang = useSyncExternalStore(subscribe, current, () => "bn" as Lang); // the server always renders Bangla
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const n = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 2 }); // Bangla digits in Bangla
  return {
    lang,
    n,
    t: (key: keyof Words, values?: Record<string, string | number>) => {
      const shown = Object.fromEntries(Object.entries(values ?? {}).map(([k, v]) => [k, typeof v === "number" ? n(v) : v]));
      return fill(dictionaries[lang][key], shown);
    },
    ordinal: (value: number) => (lang === "bn" ? `${n(value)}তম` : value + { one: "st", two: "nd", few: "rd", other: "th", many: "th", zero: "th" }[ordinals.select(value)]), // 52nd
    digits: (text: string) => (lang === "bn" ? text.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]) : text), // for the clock
    date: (iso: string) => day(iso, locale),
    mode: (m: Mode) => (lang === "bn" ? modesBn : modesEn)[m],
    topic: (x: { topic?: string; topic_bn?: string; name?: string; name_bn?: string }) => (lang === "bn" && (x.topic_bn || x.name_bn)) || x.topic || x.name || "",
    subject: (s: { subject?: string; subject_bn?: string; name?: string; name_bn?: string }) => (lang === "bn" && (s.subject_bn || s.name_bn)) || s.subject || s.name || "",
  };
}
export type Text = ReturnType<typeof useText>;
