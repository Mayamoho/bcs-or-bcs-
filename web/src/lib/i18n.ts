"use client";
// All words of the learner screens in English and Bangla.
import { useSyncExternalStore } from "react";
import { day } from "./dates";
import type { Mode } from "./types";

export type Lang = "en" | "bn";

const en = {
  jumpVault: "Go to a collection, subject or topic",
  showSecret: "Show password",
  hideSecret: "Hide password",
  planAllowance: "Practice left today",

  cardsTotal: "{n} flashcards", roundsTotal: "Games: {n}",
  readDone: "Added to today’s study calendar", retryRead: "Couldn’t update your calendar. Try again", readTotal: "{n} untimed questions",
  paceDefault: "default",
  studyNow: "Study without a timer",
  studyLead: "Read past questions by topic. Try each one, then check the explanation or save it for later.",
  studySubject: "Study this subject",
  studyTopics: "Topics",
  allTopics: "All topics",
  clearFilters: "Clear filters",
  readMatches: "{n} past questions",
  noMatches: "No past questions match these filters. Try another topic.",
  pickTopics: "Choose one or more topics, or leave them all unchecked to include the whole subject.",
  availableCount: "{n} questions available",
  exactCount: "Choose the exact number",
  retrySize: "Questions per retry",
  retryHelp: "This applies to all sets below. Smaller sets use only the questions available.",
  retryPace: "Seconds per question",
  vaultRead: "Read saved questions",
  planNow: "Current estimate",
  planGap: "Marks to gain",
  planStart: "Start with {s}",
  planChange: "Aim for {n} more correct answers in every 10.",
  planNote: "Saving updates your target. The subject changes below are for trying different scenarios.",
  resetPlan: "Reset estimates",
  lastMonth: "Previous month",
  nextMonth: "Next month",
  todayBtn: "Today",
  calendarMonth: "{d} active days · {r} untimed · {q} exam answers · {m} min",
  dayExams: "Exams taken: {n}",
  dateNote: "A dot marks days you studied or took an exam in the past 12 weeks. Only exam time is counted.",
  markGuide: "Correct +{a} · Wrong −{b} · Blank 0",
  beforeExam: "How scoring works",
  examStartHint: "The clock starts when you start the exam and keeps running if you leave. You can change answers until you submit.",
  goBlank: "Go to an unanswered question",
  goFlag: "Review marked questions",
  examDone: "Answered {a} of {b} · {n} marked",
  nextStep: "What to review next",
  focusNext: "{s} · {n} missed or unanswered. Review these explanations first.",
  reviewThese: "Review these answers",
  coachStart: "Where to start today",
  coachTip: "Read one topic, save what you find difficult, then ask the coach about anything unclear.",
  coachPlan: "My study plan",
  coachAsk: "Ask a question",
  streakValue: "{n} days",
  studyTime: "Study at your own pace",
  // navigation
  home: "Home", vault: "Vault", progress: "Progress", coach: "AI Coach", me: "Profile", admin: "Admin", login: "Log in", register: "Create account", logout: "Log out", pricing: "Plans",
  // general
  loading: "Loading", waking: "Starting the server. This can take up to a minute.", retry: "Try again", cancel: "Cancel", close: "Close", save: "Save", saved: "Saved", next: "Next", prev: "Previous", back: "Back", closeBox: "Close window", noPage: "Page not found", noPageText: "The link may be outdated, or the address was typed incorrectly.", toStart: "Go to the homepage",
  offline: "No internet connection", of: "of", questions: "questions", minutes: "min", marks: "marks", goPro: "See Pro plans", free: "Free", pro: "Pro", page: "Page", all: "All",
  // home
  hello: "Hello, {name}", target: "Preparing for the {n} BCS", start: "Start", continue: "Continue exam", running: "This exam is in progress.", unlimited: "Unlimited", leftToday: "{n} left today", noneLeft: "You have reached today's limit. It resets at midnight.", proOnly: "Pro feature",
  quickPitch: "Fit a timed test into a study break.", mockPitch: "Practise each subject in proportion to its syllabus marks.", practicePitch: "Pick one subject or mix them all.", vaultPitch: "Questions you got wrong or skipped before.",
  anySubject: "All subjects", subject: "Subject", vaultWaiting: "{n} questions in your Mistake Vault", lastExams: "Your recent exams", noExams: "You have not taken an exam yet. Start with a Quick Commute Run.", streak: "{n}-day streak",
  // exam
  left: "left", mark: "Mark for review", marked: "Marked", guess: "I'm guessing", clear: "Clear answer", palette: "Question list", submit: "Submit exam", keep: "Continue exam", leaveAsk: "Leave the exam?", leaveText: "Your answers are saved, but the timer keeps running. You can return to this exam from the home page until the time is up.", leaveMini: "This exam is not saved. If you leave now, you will lose your answers.", leave: "Leave", submitAsk: "Submit this exam?", submitText: "Not answered: {left}. Marked for review: {marked}. You cannot change your answers after submitting.",
  answered: "answered", notAnswered: "unanswered", current: "current", stSaved: "Saved", stSaving: "Saving", stOffline: "Offline. Your answers are saved on this phone.", timeUp: "Time is up. Submitting your answers.", sendFail: "Your answers are saved on this phone. They will be submitted as soon as you are back online.", examGone: "We could not find this exam.",
  // result
  result: "Result", passed: "Passed", failed: "Not passed", passMark: "Pass mark {n}%", correct: "Correct", wrong: "Wrong", skipped: "Skipped", bySubject: "Subject-wise result", byTopic: "Weak topics", saved14: "Added to your Mistake Vault: {n} questions", review: "Answers and explanations", showWrong: "Wrong and skipped", showAll: "All questions", yourAnswer: "Your answer", rightAnswer: "Correct answer", noAnswer: "You did not answer this question",
  explain: "Explain simply with AI", explaining: "Writing the explanation", summary: "In short", whyCorrect: "Why this answer is correct", whyWrong: "Where you went wrong", example: "Real-life example", tip: "How to remember it", byGemini: "Written by Google Gemini. AI can be wrong, so please check the references.", byCoach: "Written by the app's own coach.",
  report: "Report a problem", reportWhy: "What is the problem with this question?", r_wrong_answer: "The given answer is wrong", r_typo: "Spelling mistake", r_outdated: "The information is outdated", r_unclear: "The question is unclear", reportNote: "Details (optional)", send: "Send report", thanks: "Thank you. Our team will check this question.", autoSent: "The time ran out, so this exam was submitted automatically.", sample: "Sample question",
  // guess coach
  guessCoach: "Guess Coach", gNone: "If you are not sure about an answer, tap \"I'm guessing\" during the exam. After 5 guesses you can see here whether guessing helps or hurts your score.", gNet: "Your {n} guesses added {m} marks to your score.", gKeep: "You can guess when you are able to rule out at least one option.", gNarrow: "Guess only when you are choosing between two options.", gSkip: "Skip the question unless you can rule out two options.", gWithout: "Without guessing you would have scored {n}.", gSure: "Correct when sure", gGuess: "Correct when guessing", gEven: "Guessing helps when more than {n}% of your guesses are correct.",
  // vault
  vaultTitle: "Mistake Vault", vaultIntro: "All the questions you got wrong or skipped are saved here. Answer a question correctly {n} times in a row to master it.", waiting: "To review", mastered: "Mastered", retryNow: "Retry vault", vaultEmpty: "No questions yet. After an exam, the ones you got wrong or skipped will appear here.", masteredEmpty: "You have not mastered any question yet.", missed: "missed {n}×", lockVault: "The Free plan saves the questions you missed. With Pro you can retake them until you have mastered them.",
  // progress
  average: "Average", best: "Highest", exams: "Exams", scoreNote: "Mistake Vault exams are not included in your average, highest score or graph, because you have already seen those questions.", trend: "Score graph", accuracy: "{n}% correct", lockProgress: "Pro shows how many marks you lose in each subject, how to reach your target, your weak topics and an analysis of your guesses.", history: "All exams", pass: "pass mark", noData: "Take at least one exam to see your progress.",
  // coach
  coachTitle: "AI Coach", coachIntro: "AI Coach looks at your last 20 exams, your study habits and your target, and prepares a study plan for the next 7 days.", makePlan: "Create my study plan", newPlan: "Update my plan", weak: "What to study first", strong: "Where you are doing well", plan7: "7-day plan", day: "Day {n}", tactic: "Exam strategy", lockCoach: "With Pro you get a personal study plan based on your exam date, answers to your questions and simple AI explanations for the questions you missed.", needData: "Answer at least 10 questions first to get a study plan.", takeExam: "Take an exam",
  // account
  name: "Name", email: "Email", password: "Password", newPassword: "New password", currentPassword: "Current password", bcs: "Target BCS", profile: "Personal details", subscription: "Subscription", freePlan: "You are on the Free plan.", proUntil: "Your Pro plan is valid until {d}", extend: "Extend Pro", period: "{a} to {b}", payments: "Payments", changePw: "Change password", pwChanged: "Password changed. You have been logged out on all other devices.", pwRule: "At least 8 characters, with a letter and a number.", haveAccount: "Already have an account?", noAccount: "Don't have an account?", welcomeBack: "Log in to your account", joinTitle: "Create your free account", language: "Language",
  // pricing and checkout
  pricingTitle: "Choose your plan", pricingIntro: "Pay once for the full period. Plans do not renew automatically.", days: "{n} days", popular: "Covers your full prelim preparation", choose: "Choose plan", freeCol: "Free", proCol: "Pro", perDay: "about {n} taka a day",
  checkout: "Checkout", testNote: "This is a demo payment. You will not be charged, and we will never ask for a card number, PIN or OTP.", method: "Payment method", code: "Partner code (optional)", apply: "Apply", listPrice: "Price", discount: "Discount", total: "Total", toPay: "Continue to payment", payTitle: "Demo payment", payPick: "Choose how this demo payment should end:", pay: "Pay {n} taka", payFail: "Fail the payment", payCancel: "Cancel payment", okTitle: "Congratulations, your Pro plan is active", okText: "You can use all features until {d}.", failTitle: "Your payment was not completed", failText: "You have not been charged. Please try again.", startMock: "Take an exam",
  // first page
  heroTitle: "BCS preliminary preparation on your phone", heroText: "Try a timed test, see where you lost marks and practise the questions you missed.", startFree: "Start free", tryOne: "Try a question",
  plusOne: "Correct answer: +1 mark", minusHalf: "Wrong answer: −0.5 marks", simply: "Simple explanation", nextQ: "Next question", yourScore: "Your score: {n}", keepScore: "Save my score", watch: "Watch the app video", newHere: "New to the app? See all the features in a two-minute video.",
  tryTitle: "Try it without an account", miniTitle: "Free demo exam", miniText: "10 questions from 10 subjects in 5 minutes, with negative marking, a question list and Mark for Review. You get all the answers with explanations at the end.", miniStart: "Take the demo exam", miniStartShort: "Start the exam", miniAgain: "Take another demo exam", miniMissed: "Wrong or skipped: {n} questions. With a free account they are saved in your Mistake Vault for revision.", miniPerfect: "All 10 answers are correct! Now try a Quick Commute Run: 50 questions in 30 minutes.",
  guessTitle: "Should you guess an answer?", guessText: "Cross out the options you are sure are wrong.", crossOut: "Cross out option {l}", guessOdds: "Chance of a correct guess: 1 in {n}", guessMean: "{m} marks per guess on average", guess0: "A blind guess costs you marks on average. Skip this question.", guess1: "You neither gain nor lose here. Answer if you can rule out one more option.", guess2: "You can guess now. On average you will gain marks.", guess3: "Only one option is left, so this must be the answer.",
  walkTitle: "App video guide", walkText: "This two-minute video shows the features for visitors, Free users, Pro users and admins. Click a part to jump to it.",
  w1: "Without an account", w1t: "Sample question, feature list and demo exam", w2: "Free user", w2t: "Question bank, search, a Quick Commute Run with OMR sheet, result and Mistake Vault", w3: "Pro user", w3t: "BCS 200 Model Test, AI explanations, custom quiz, challenge, target marks and AI Coach", w4: "Admin", w4t: "Questions, users, results, exam rules and plans",
  f1: "50 questions in 30 minutes", f1t: "The Quick Commute Run is easy to take with one hand. If the internet drops, your answers stay saved on the phone.",
  f2: "A reliable timer", f2t: "The timer runs on the server. It stays correct if you refresh the page or lock your phone, and the exam is submitted automatically when the time is up.",
  f3: "Revise your mistakes", f3t: "Questions you got wrong or skipped are saved in your Mistake Vault. Two correct answers in a row, and the question is mastered.",
  f4: "Guess analysis", f4t: "A wrong answer costs half a mark. Guess Coach shows whether your guesses raise or lower your score.",
  f5: "Simple AI explanations", f5t: "AI Coach explains the questions you missed with real-life examples, in Bangla or English, and prepares a 7-day study plan.",
  footer: "This is an independent practice app. It has no connection with the Bangladesh Public Service Commission (PSC).",
  // vault by topic
  shelvesTitle: "Your mistakes by subject and topic", shelvesHint: "Select a subject. You can take a separate exam with the mistakes of each topic.", vaultDone: "{a} of {b} mastered", retryN: "Retry {n}", retryMix: "Retry a mix of {n}", seeQuestions: "See the questions", wrongN: "{n} wrong", skippedN: "{n} skipped", waitingN: "{n} to review", allMastered: "All mastered",
  setsTitle: "Sets picked for you", set_stubborn: "Repeated mistakes", set_stubborn_t: "Missed three times or more", set_almost: "Almost mastered", set_almost_t: "One more correct answer needed", set_skipped: "Skipped", set_skipped_t: "Questions you did not answer", set_old: "Due for revision", set_old_t: "Not seen for more than a week", set_saved: "Saved questions", set_saved_t: "Saved or marked for review by you",
  showAnswer: "Show the answer", unsave: "Remove from list", savedEmpty: "You have not saved any question yet. Tap “Mark for review” in an exam or “Save” next to a question to keep it here.", runningOther: "You have a Mistake Vault exam in progress. Finish it first.", emptySet: "There are no questions here right now.",
  markNote: "After the exam you will find it in your Mistake Vault under “Saved questions”.", guessNote: "This guess is counted separately. The result will show whether guessing helped you.",
  // sources
  sources: "References and further reading", sourcesNote: "Our team checked and added these references. They are not generated by AI.", searchMore: "Search on {p}",
  // result
  wonLost: "Your marks in detail", rightPlus: "{n} correct", wrongMinus: "{n} wrong", emptyZero: "{n} skipped", ifEmpty: "You lost {n} marks for wrong answers. If you had skipped those questions, your score would be {m}.", noLoss: "You lost no marks for wrong answers. Great work!", tempo: "You took {m} minutes, about {s} seconds per question. The real exam allows {r} seconds per question.",
  sortLost: "Most marks lost", sortSyllabus: "Syllabus order", inReal: "{n} marks in the real exam", gotMarks: "{a} of {b} marks", biggestLoss: "You lost the most marks in {s}: {n}.", allRight: "All your answers are correct.", before: "earlier {n}%", wasBefore: "Average of previous exams: {n}%", seeMistakes: "See mistakes: {n}", practise: "Practise this subject", practiseTopic: "Practise", openVault: "Open in Mistake Vault", lostHere: "{n} marks lost", topicsHere: "Topics in this subject",
  legendRight: "Correct", legendWrong: "Wrong", legendEmpty: "Skipped", legendBefore: "Your previous average", weakIntro: "The topic where you lost the most marks comes first.", noWeak: "We found no weak topics in this exam.",
  markedTitle: "Marked for review", markedText: "Marked for review: {n} questions. Correct among them: {r}. You will find all of them in your Mistake Vault.", markedNone: "You did not mark any question in this exam. Tap “Mark for review” when you want to see a question again later.", showMarked: "Marked", showGuessed: "Guessed", allSubjects: "All subjects",
  // progress
  ifToday: "Your expected score today", outOf: "of 200", range: "Expected range: {a} to {b}", rangeNote: "Based on your last 20 exams and the mark distribution of the syllabus.", rangeSome: "We have data for {n} of the 10 subjects. The other subjects are counted as zero.", rideAsk: "How much did you score in your last model test, out of 200?", simpleNote: "An estimate from your average score. Pro calculates it subject by subject, using the mark distribution of the syllabus.", yourStation: "You are here", nextStation: "You need {n} more marks to reach your target.", goalStation: "Your target", lineNote: "Each station of the MRT-6 metro line stands for 10 marks. Many coaching centres consider 120 a safe score, but the PSC does not publish a cut mark.", arrived: "Congratulations! You have reached your target.", allStations: "All stations",
  numbers: "Your preparation at a glance", answeredQ: "Questions answered", hours: "Hours practised", lost: "Marks lost to wrong answers", pace: "Average seconds per question", streakDays: "Current streak (days)", paceOk: "real exam: {n} seconds",
  calendar: "Study calendar", calendarText: "You took exams on {n} days in the last 12 weeks.", dayInfo: "{d}: {n} questions, {m} minutes", dayNone: "{d}: no activity recorded", less: "less", more: "more",
  planner: "How to reach your target", plannerText: "Choose a target out of 200. Your estimate uses previous answers and the syllabus marks for each subject.",
  stakeTitle: "Your 200 marks by subject", stakeText: "If you took the real exam today, you would score about {a} out of 200 and lose about {b}.", untested: "Not practised yet",
  topicMap: "Which topics to study first", topicMapText: "Topics are sorted by your own performance. Start with the first list.", topicsEarly: "We cannot identify your weak topics yet. The list becomes more accurate as you take more exams.", met: "{a} of {b} correct", moreTopics: "Show all {n}", fewTopics: "Show fewer",
  whyGuess: "Guess or skip?", whyGuessText: "A correct answer adds 1 mark and a wrong one takes away 0.5. If you guess blindly, your score goes down on average. If you can rule out two options, it goes up. In a 200-question exam this can change your result.",
  labUnsure: "Questions you are not sure about", labRule: "Options you can rule out", labResult: "Expected marks from guessing", labVerdict0: "Skip these questions.", labVerdict1: "No gain and no loss.", labVerdict2: "Guess. You will gain marks on average.", yourGuesses: "Your guess results",
  // coach
  today: "Today", missionsTitle: "Today's tasks", missionsDone: "{a} of {b} completed", m_vault: "Retake {n} mistakes: {s}", m_vault_t: "Revising your mistakes is the fastest way to improve your score.", m_practice: "Practise {s}", m_practice_t: "You are losing the most marks in this subject.", m_practice_new: "One question from each subject, to see where you stand.", m_run: "Take a Quick Commute Run", m_run_t: "50 questions in 30 minutes to improve your speed.", m_mock: "Friday: Full Mock Exam", m_mock_t: "A complete model test with 100 questions.", doneToday: "Completed", allDone: "You have completed all of today's tasks. Well done!",
  weekPlan: "Your 7-day plan", planMade: "Created on {d}", tick: "Done", dayDone: "{a} of 7 days completed", shelfTitle: "What to read and how", shelfText: "Your performance in each subject, how to study it, and useful books and websites.", freeLinks: "Free websites", books: "Books", examDay: "On the exam day",
  // home
  goodMorning: "Good morning, {name}", goodNoon: "Good afternoon, {name}", goodEvening: "Good evening, {name}", saying: "Daily reading", mixOf: "From all 10 subjects, following the syllabus marks",
  onRoute: "How far is your preparation?", seeProgress: "See detailed progress", nextStop: "Next station: {s}", rideText: "You move forward with every correct answer.",
  // free and Pro compared
  c_read: "All past BCS questions with answers", c_fun: "Streak, badges and leaderboard", c_basic: "Score, subject-wise result and answer review", c_vault: "Exams from your Mistake Vault", c_deep: "Marks analysis, target planner, weak topics and Guess Coach", c_ai: "Personal study plan, AI Coach and AI explanations", yes: "Included", no: "Not included", perDayN: "{n} a day", freeDaily: "Free every day",
  theme: "Light or dark mode",
  // progress in plain words
  unknownMarks: "Subjects you have not practised yet have {n} more marks.", oneSquare: "Each square stands for 1 mark of the real exam.", getL: "You score", loseL: "You lose", openL: "Not practised yet", youGet: "Score: {n}", youLose: "Loss: {n}",
  startHere: "Start with this subject. You can gain the most marks here.", wantMarks: "Target marks", routeNow: "You would score about {a} now. You need {b} more marks.", routeReached: "You would already score about {a} now. You can set a higher target.", routeTitle: "Suggested improvements by subject", routeText: "Compare your current accuracy with the suggested goal per 10 questions. Use + and − to see how the estimated score changes.", nowTen: "now {n} of 10",
  goalTen: "{n} of 10", plusMarks: "+{n} marks", oneMore: "{s}: one more correct", oneLess: "{s}: one fewer correct", otherSubjects: "Change the other subjects", makes: "This would give you about {n} out of 200.", tooHigh: "Even with 9 out of 10 correct in every subject, you would score about {n}.",
  saveTarget: "Save target", targetSaved: "Target saved. AI Coach will now plan for {n} marks.", g_weak: "Study first", g_weak_t: "You got less than half of these questions right.", g_fair: "Needs more practice", g_fair_t: "You got 50% to 75% of these questions right.", g_strong: "Well prepared",
  g_strong_t: "You got 75% or more right. An occasional revision is enough.", g_new: "Not enough data", g_new_t: "You have answered only one or two questions from these topics.",
  // past BCS
  pastTitle: "Past BCS question bank", pastPitch: "MCQs on what past BCS exams asked", pastIntro: "{n} MCQs on facts asked in the {a} to the {b} BCS preliminary. The questions, options and explanations are written by us.", bcsTag: "{n} BCS", pastTagNote: "This fact was asked in the {n} BCS. The question is in our own words.", pastMix: "Mixed quiz from all BCS exams", pastByExam: "One exam at a time",
  pastRight: "{a} of {b} answered correctly", asCards: "Study as flashcards", pastRunning: "You have a past BCS exam in progress. Finish it first.",
  // quick practice
  pastNav: "Question bank", morePractice: "More practice", rapidShort: "As many correct answers as you can in a minute", matchShort: "Match each question with its answer",
  play: "Quick practice", playIntro: "Revise with flashcards or a short game when you have a few minutes. These do not affect your average score.", cardsTitle: "Flashcards", cardsText: "Read the question, think of the answer and turn the card to check. Cards you missed come back the next day, and cards you knew come back after a few days.", rapidTitle: "60-second quiz", rapidText: "Each question comes with one answer. Say whether it is correct or wrong. You have 60 seconds.", matchTitle: "Match the answers",
  matchText: "Match each question with its correct answer. There are three rounds, so finish as fast as you can.", dueN: "{n} cards to revise today", dueNone: "No cards to revise today. You can learn some new ones.", boxesTitle: "Your card progress", boxesText: "When you know a card, it moves to the next stage and comes back later. When you miss it, it starts again from the first stage.", afterDays: "after {n} days", afterDay: "the next day",
  deckMix: "Mixed cards", deckMistakes: "From my mistakes", deckPast: "From past BCS exams", knew: "I knew it", forgot: "I didn't know", backTomorrow: "You will see this card again tomorrow.", backIn: "You will see this card again in {n} days.",
  cardKeys: "Press Space to turn the card. Right arrow if you knew it, left arrow if you didn't.", cardSwipe: "You can also swipe right if you knew it, or left if you didn't.", deckDone: "You knew {a} of {b} cards.", deckDoneText: "The cards you missed will come back tomorrow.", moreCards: "More cards", deckEmpty: "There are no cards here right now.", quit: "End",
  isIt: "Is this answer correct?", sayYes: "Correct", sayNo: "Wrong", startClock: "Start now", gameRule: "+1 for a correct call and −0.5 for a wrong one, as in the real exam.", points: "{n} points", rapidSum: "{a} correct, {b} wrong",
  inARow: "{n} in a row", bestHere: "Highest on this device: {n}", newBest: "New record!", playAgain: "Play again", lookAgain: "Review these questions", board: "Round {a} of {b}", matchHow: "Tap a question, then tap its answer.",
  matchDone: "You matched everything in {s} seconds", wrongTries: "Wrong attempts: {n}", bestTime: "Best time on this device: {n} seconds", gameEmpty: "There are not enough questions for a game right now. Finish your running exam first.", allPlay: "All quick practice",
  // coach: goal, findings, questions
  goalTitle: "Your target", goalText: "AI Coach uses this information to prepare your study plan. You can change it at any time.", examDate: "Exam date", examDateHint: "Leave this empty if the PSC has not announced the date yet.", dailyMinutes: "Daily study time (minutes)", dailyHint: "15 to 600", targetScore: "Target marks",
  targetHint: "Between 40 and 200. Many consider 120 a safe score.", daysLeft: "{n} days left", examToday: "Your exam is today. Best of luck!", goalChanged: "Saved. Update your plan to match the new target.", findingsTitle: "Analysis of your preparation", findingsText: "Based on your last 20 exams. What costs you the most marks is shown first.", lv_good: "Good",
  lv_watch: "Needs attention", lv_bad: "Losing marks", howTo: "How to study it", weakTopics: "Topics to start with", gainNote: "Getting 10% more answers right here adds about {n} marks.", dayMinutes: "{n} minutes", openCards: "Open flashcards",
  askTitle: "Ask AI Coach", askText: "The answer is based on your results, study habits and target. It may come from Google Gemini, so please do not share personal information.", askLabel: "Your question", askSend: "Ask", ask1: "What should I study today?", ask2: "Which subject should I study first?", ask3: "Should I guess more often?",
  ask4: "How can I remember what I study?", ask5: "How can I answer faster?", m_cards: "Revise {n} flashcards", m_cards_t: "{n} cards are due today.", m_cards_new: "Revise key facts in a few minutes.", f6: "Flashcards and past BCS questions", f6t: "Revise with flashcards, play a 60-second quiz and practise facts from the 27th to the 50th BCS.",
  c_cards: "Flashcards", c_rounds: "Quiz games",
  // menu, streak, leaderboard
  moreNav: "More", pastTab: "Questions", moreTitle: "Menu", ranking: "Leaderboard", streakNav: "Streak", features: "Features", walkNav: "Video", firstNav: "Home", groupLearn: "Study and practice", groupMe: "My preparation", groupApp: "Others", proBoxTitle: "Unlock all features", proBoxText: "BCS 200 Model Test, Mistake Vault exams and AI Coach.",
  dayWorked: "practised", dayFree: "no practice", dayComing: "upcoming", streakBig: "day streak", streakStart: "Start your streak today", streakToday: "You’ve practised today. Keep it going tomorrow.", readyFirst: "Start with a short practice session.", streakOpen: "Read 10 questions, review 10 flashcards or finish a quiz today.",
  streakRule: "A day is added to your streak when you answer 10 different untimed questions, finish an exam, review 10 flashcards or play a quiz game. A new day starts at midnight, Dhaka time.", longest: "Longest streak", totalDays: "Total days practised", nextBadge: "Next badge in {n} days", badges: "Badges", badgeOpen: "not earned yet", shareStreak: "Share", shareText: "I am on a {n}-day streak in my BCS preparation!", copied: "Link copied", thisWeek: "This week", seeAll: "See all",
  boardIntro: "The ranking starts again every week. Take exams regularly and see how you compare with others.", boardPeriod: "Period", period_week: "This week", period_last: "Last week", period_month: "This month", boardWho: "Learners", boardAll: "Everyone", boardMine: "{n} BCS", boardRuleTitle: "How are points calculated?", boardRule: "Your latest answer to each question is counted: +1 for a correct answer and −0.5 for a wrong one. Repeating a question you already got right does not add points, but correcting an earlier mistake does.",
  boardPrivacy: "Others can only see your first name and the initial of your last name.", hideMe: "Hide me from the leaderboard", showMe: "Show me on the leaderboard", hiddenNote: "You are hidden from the leaderboard. Others cannot see your points.", myRank: "Your rank: {n}", gapUp: "{n} more points to reach the next rank", topPlace: "You’re in first place.", noPoints: "You have no points yet. Take one exam to join the leaderboard.", boardEmpty: "No one has earned points in this period yet.", getPoints: "Take an exam", learnersN: "{n} learners", you: "You", bestNow: "Top 3 this week",
  // question bank
  paperHad: "The paper had {n} questions.", byYear: "By BCS", byTopicTab: "By topic", qN: "{n} questions in total", timedTitle: "Take an exam", timedText: "Choose a shorter set or work through the available questions.", timedSome: "{n}-question exam", timedAll: "Full exam: {n} questions", readTitle: "Questions with explanations", readFree: "Free for everyone, with no daily limit.", readHint: "Tap an option to see the correct answer and its explanation.", allOpen: "Show all answers", allClosed: "Hide all answers", toBank: "Back to the question bank",
  pastHow: "The preliminary had 100 questions up to the 34th BCS and has had 200 since the 35th. Questions from the special BCS exams for doctors and teachers are not included.", rightNow: "Correct!", notRight: "Wrong. The correct answer is {l}.",
  modelPitch: "Practise at the pace of the BCS preliminary exam.",
  featuresTitle: "All features", featuresText: "Choose a feature to try it.", forAll: "No account needed", forFree: "Free", forPro: "Pro", featuresN: "{n} features",
  walkPageTitle: "See the whole app in two minutes", lookAround: "Explore more", featuresShort: "See what each feature does and who can use it.", walkShort: "A two-minute video of the Free, Pro and admin sections.", pastShort: "Questions with explanations from 19 BCS exams, from the 27th to the 50th.",
  // search, own quiz, challenge, results, questions and answers
  searchNav: "Search", searchTitle: "Search questions", searchLabel: "Type any word, name or topic", searchHint: "Try a keyword or part of a question. Small spelling mistakes are OK.", searchGo: "Search", searchTry: "Examples:", searchFound: "{n} questions found for “{q}”", searchNone: "No questions found for “{q}”. Please try another word.", searchPast: "Find a question",
  saveIt: "Save", savedIt: "Saved", savedNote: "You can find saved questions in your Mistake Vault.",
  quizNav: "Custom quiz", quizTitle: "Create a custom quiz", quizIntro: "Choose your subjects, quiz length and time per question.", quizFrom: "Question type", q_all: "All questions", q_past: "Past BCS questions", q_new: "New questions", q_mistakes: "My mistakes", q_saved: "Saved questions", quizSubjects: "Subjects", quizSubjectsHint: "Leave this blank to include all subjects.", quizCount: "Number of questions", quizPace: "Time per question",
  pace_fast: "{n} seconds (fast)", pace_exam: "{n} seconds (like the real exam)", pace_calm: "{n} seconds (relaxed)", quizSum: "{q} questions, {m} minutes", quizStart: "Start quiz", quizPro: "Free quizzes can include up to {n} questions.", quizRunning: "You have a quiz in progress.", quizShort: "If there aren’t enough matching questions, your quiz will be shorter.", quizPitch: "Set your own pace and pick your subjects.",
  challengeNav: "Challenge", challengeTitle: "Challenge a friend", challengeIntro: "Share a link to compete on the same questions. Play when you like before the deadline. The higher score wins, with time as the tiebreaker.", challengeNew: "New challenge", challengeMake: "Create a challenge", challengeMine: "Your challenges", challengeNone: "You haven’t created a challenge yet.", challengeBy: "{name} has challenged you", challengeYours: "Your challenge", challengeFacts: "{q} questions, {m} minutes", challengeOpen: "Open until {d}", challengeClosed: "This challenge has ended.",
  challengePlay: "Start the exam", challengeGoOn: "Continue the exam", challengeSend: "Share the link", challengeText: "Can you beat my score?", challengeLink: "Link", challengePlayers: "Participants", challengePlayersN: "{n} joined", challengeWait: "You can see everyone's score after you finish your exam.", challengeAlone: "No one has joined yet. Share the link with a friend.", challengePlaying: "in progress", challengeDone: "completed", challengeSeconds: "{m} min {s} s", challengeWon: "You are in the lead!", challengePlace: "Your position: {n}", challengeSee: "See how you compare with your friends", challengeGone: "We could not find this challenge. Check the link or create a new challenge.", challengeJoin: "Accept the challenge", challengeFree: "Sign in or create a free account to join.", challengeRival: "Challenge them again", challengePitch: "Compare your scores on the same questions.", challengeOther: "You have another challenge in progress. Finish it first.",
  resultsNav: "All results", resultsTitle: "All your exam results", resultsKind: "Exam type", resultsNone: "No results match this filter.", resultsAll: "All exams", resultsSee: "See all results",
  sheetNumbers: "List", sheetOmr: "OMR sheet", sheetHint: "Tap a circle to choose an answer or a number to read the question.", sheetRow: "Question {n}", ahead: "Ahead of {n}% of the learners",
  faqNav: "FAQ", faqTitle: "Frequently asked questions", faqIntro: "Answers to common questions about exams, marking, plans and your account.", faqFind: "Search the FAQ", faqNone: "No answers found. Please try another word.", faqMore: "See all questions", faqShort: "Frequently asked questions",
};
type Words = typeof en;

const bn: Words = {
  jumpVault: "তালিকা, বিষয় বা অধ্যায় বেছে নিন",
  showSecret: "পাসওয়ার্ড দেখুন",
  hideSecret: "পাসওয়ার্ড লুকান",
  planAllowance: "আজ আর কতবার পরীক্ষা দিতে পারবেন",

  cardsTotal: "{n}টি ফ্ল্যাশকার্ড", roundsTotal: "খেলা {n}টি",
  readDone: "আজকের পড়ার হিসাবে যোগ হয়েছে", retryRead: "পড়ার হিসাব রাখা যায়নি। আবার চেষ্টা করুন", readTotal: "নিজের মতো অনুশীলন করেছেন {n}টি প্রশ্ন",
  paceDefault: "নির্ধারিত সময়",
  studyNow: "নিজের মতো পড়ুন",
  studyLead: "বিষয় বা অধ্যায় বেছে নিন। উত্তর দিয়ে ব্যাখ্যা দেখুন। কঠিন প্রশ্নগুলো পরে পড়ার জন্য রেখে দিন।",
  studySubject: "এই বিষয়টি পড়ুন",
  studyTopics: "অধ্যায়",
  allTopics: "সব অধ্যায়",
  clearFilters: "সব মুছুন",
  readMatches: "বিগত বিসিএসের {n}টি প্রশ্ন",
  noMatches: "এখানে বিগত বিসিএসের কোনো প্রশ্ন পাওয়া যায়নি। অন্য অধ্যায় বেছে দেখুন।",
  pickTopics: "এক বা একাধিক অধ্যায় বেছে নিন। কিছু না বাছলে পুরো বিষয় থেকেই প্রশ্ন আসবে।",
  availableCount: "মোট {n}টি প্রশ্ন আছে",
  exactCount: "প্রশ্নসংখ্যা ঠিক করুন",
  retrySize: "একবারে কয়টি প্রশ্ন চান?",
  retryHelp: "তালিকায় প্রশ্ন কম থাকলে যতগুলো আছে, ততগুলোই পাবেন।",
  retryPace: "প্রতি প্রশ্নে সময় (সেকেন্ড)",
  vaultRead: "জমিয়ে রাখা প্রশ্ন পড়ুন",
  planNow: "এখন পেতে পারেন",
  planGap: "লক্ষ্যে পৌঁছাতে বাকি",
  planStart: "আগে পড়ুন {s}",
  planChange: "প্রতি ১০টি প্রশ্নের মধ্যে আরও {n}টির উত্তর ঠিক করার চেষ্টা করুন।",
  planNote: "শুধু লক্ষ্য নম্বরটিই সংরক্ষিত হবে। নিচে বিষয়ভিত্তিক হিসাব বদলে সম্ভাব্য ফল দেখুন।",
  resetPlan: "আগের হিসাব দেখুন",
  lastMonth: "আগের মাস",
  nextMonth: "পরের মাস",
  todayBtn: "আজ",
  calendarMonth: "{d} দিন পড়েছেন · অনুশীলন {r}টি · পরীক্ষায় উত্তর {q}টি · {m} মিনিট",
  dayExams: "পরীক্ষা দিয়েছেন {n}টি",
  dateNote: "গত ১২ সপ্তাহে যেদিন পড়েছেন বা পরীক্ষা দিয়েছেন, সেই তারিখে বিন্দু আছে। শুধু পরীক্ষার সময় গোনা হয়।",
  markGuide: "সঠিক +{a} · ভুল −{b} · উত্তর না দিলে ০",
  beforeExam: "নম্বরের হিসাব",
  examStartHint: "পরীক্ষা শুরু করলেই সময় গোনা শুরু হবে। বেরিয়ে গেলেও সময় চলবে। জমা দেওয়ার আগে উত্তর বদলাতে পারবেন।",
  goBlank: "বাকি প্রশ্নে যান",
  goFlag: "চিহ্নিত প্রশ্ন দেখুন",
  examDone: "{b}টির মধ্যে {a}টির উত্তর দিয়েছেন · চিহ্নিত {n}টি",
  nextStep: "এবার কী পড়বেন",
  focusNext: "{s} · {n}টি প্রশ্নে ভুল হয়েছে বা উত্তর দেননি। আগে এগুলোর ব্যাখ্যা দেখুন।",
  reviewThese: "এই উত্তরগুলো দেখুন",
  coachStart: "আজ কোথা থেকে শুরু করবেন",
  coachTip: "একটি অধ্যায় পড়ুন। কঠিন প্রশ্নগুলো রেখে দিন। কোথাও আটকে গেলে কোচকে জিজ্ঞেস করুন।",
  coachPlan: "আমার পড়ার রুটিন",
  coachAsk: "প্রশ্ন করুন",
  streakValue: "{n} দিন",
  studyTime: "নিজের মতো পড়ুন",
  home: "হোম", vault: "খাতা", progress: "অগ্রগতি", coach: "AI Coach", me: "প্রোফাইল", admin: "অ্যাডমিন", login: "লগইন", register: "রেজিস্ট্রেশন করুন", logout: "লগআউট", pricing: "প্যাকেজ",
  loading: "লোড হচ্ছে", waking: "সার্ভার চালু হচ্ছে। সর্বোচ্চ ১ মিনিট সময় লাগতে পারে।", retry: "আবার চেষ্টা করুন", cancel: "বাতিল করুন", close: "বন্ধ করুন", save: "সেভ করুন", saved: "সেভ হয়েছে", next: "পরবর্তী", prev: "পূর্ববর্তী", back: "ফিরে যান", closeBox: "উইন্ডো বন্ধ করুন", noPage: "পেজটি খুঁজে পাওয়া যায়নি", noPageText: "লিংকটি পুরনো হতে পারে, অথবা ঠিকানা লিখতে ভুল হয়েছে।", toStart: "হোমপেজে যান",
  offline: "ইন্টারনেট সংযোগ নেই", of: "/", questions: "প্রশ্ন", minutes: "মিনিট", marks: "নম্বর", goPro: "Pro প্যাকেজ দেখুন", free: "ফ্রি", pro: "Pro", page: "পেজ", all: "সব",
  hello: "হ্যালো, {name}", target: "{n} বিসিএসের প্রস্তুতি", start: "শুরু করুন", continue: "পরীক্ষা চালিয়ে যান", running: "এই পরীক্ষা এখনো শেষ হয়নি।", unlimited: "সীমাহীন", leftToday: "আজ আরও {n} বার দিতে পারবেন", noneLeft: "আজকের লিমিট শেষ। রাত ১২টার পর আবার দিতে পারবেন।", proOnly: "শুধু Pro প্ল্যানে",
  quickPitch: "অল্প সময়ে কয়েকটি বিষয়ের প্রস্তুতি যাচাই করুন।", mockPitch: "সিলেবাসে যে বিষয়ে যত নম্বর, সেই অনুপাতে প্রশ্ন পাবেন।", practicePitch: "একটি বিষয় বেছে নিন বা সব বিষয় মিলিয়ে পরীক্ষা দিন।", vaultPitch: "যেসব প্রশ্নের উত্তর ভুল হয়েছে বা দেননি।",
  anySubject: "সব বিষয়", subject: "বিষয়", vaultWaiting: "ভুলের খাতায় {n}টি প্রশ্ন জমা আছে", lastExams: "সাম্প্রতিক ফলাফল", noExams: "প্রথম পরীক্ষা শেষ করলেই এখানে ফলাফল দেখতে পাবেন।", streak: "{n} দিনের স্ট্রিক",
  left: "বাকি", mark: "রিভিউতে রাখুন", marked: "রিভিউতে রাখা", guess: "আন্দাজে দিচ্ছি", clear: "উত্তর মুছে ফেলুন", palette: "প্রশ্ন তালিকা", submit: "জমা দিন", keep: "পরীক্ষা চালিয়ে যান", leaveAsk: "পরীক্ষা থেকে বের হতে চান?", leaveText: "আপনার উত্তরগুলো সেভ করা আছে, তবে সময় চলতে থাকবে। সময় শেষ হওয়ার আগে হোম পেজ থেকে আবার পরীক্ষায় ফিরতে পারবেন।", leaveMini: "এই পরীক্ষাটি সেভ হয় না। এখন বের হলে আপনার উত্তরগুলো মুছে যাবে।", leave: "বের হয়ে যান", submitAsk: "উত্তরপত্র জমা দেবেন?", submitText: "{left}টি প্রশ্নের উত্তর বাকি। {marked}টি প্রশ্ন পরে দেখার জন্য রেখেছেন। জমা দিলে আর উত্তর বদলাতে পারবেন না।",
  answered: "উত্তর দেওয়া", notAnswered: "উত্তর বাকি", current: "বর্তমান প্রশ্ন", stSaved: "সেভ হয়েছে", stSaving: "সেভ হচ্ছে", stOffline: "ইন্টারনেট নেই। উত্তরগুলো ফোনে সেভ আছে।", timeUp: "সময় শেষ। উত্তরপত্র জমা হচ্ছে।", sendFail: "উত্তরগুলো এই ডিভাইসে রাখা আছে। ইন্টারনেট সংযোগ ফিরলে আবার জমা দেওয়ার চেষ্টা করব।", examGone: "পরীক্ষাটি খুঁজে পাওয়া যায়নি।",
  result: "ফলাফল", passed: "পাস", failed: "ফেল", passMark: "পাস মার্ক {n}%", correct: "সঠিক", wrong: "ভুল", skipped: "উত্তর দেননি", bySubject: "বিষয়ভিত্তিক ফলাফল", byTopic: "দুর্বল টপিক", saved14: "{n}টি প্রশ্ন আপনার ভুলের খাতায় জমা হয়েছে", review: "উত্তর ও ব্যাখ্যা দেখুন", showWrong: "ভুল ও অনুত্তরিত", showAll: "সব প্রশ্ন", yourAnswer: "আপনার উত্তর", rightAnswer: "সঠিক উত্তর", noAnswer: "এই প্রশ্নের উত্তর দেননি",
  explain: "AI দিয়ে সহজ ব্যাখ্যা দেখুন", explaining: "ব্যাখ্যা তৈরি হচ্ছে", summary: "সংক্ষেপে", whyCorrect: "উত্তরটি কেন সঠিক", whyWrong: "আপনার ভুল কোথায়", example: "বাস্তব উদাহরণ", tip: "মনে রাখার কৌশল", byGemini: "ব্যাখ্যাটি Google Gemini-এর তৈরি। AI-এর ভুল হতে পারে, তাই রেফারেন্স মিলিয়ে নিন।", byCoach: "ব্যাখ্যাটি অ্যাপের নিজস্ব কোচের তৈরি।",
  report: "ভুল রিপোর্ট করুন", reportWhy: "প্রশ্নটিতে কী সমস্যা পেয়েছেন?", r_wrong_answer: "উত্তর ভুল দেওয়া আছে", r_typo: "বানান ভুল", r_outdated: "তথ্য আপডেট করা নেই", r_unclear: "প্রশ্নটি অস্পষ্ট", reportNote: "বিস্তারিত লিখুন (ঐচ্ছিক)", send: "রিপোর্ট পাঠান", thanks: "ধন্যবাদ। আমাদের টিম প্রশ্নটি যাচাই করবে।", autoSent: "সময় শেষ হওয়ায় উত্তরপত্র জমা হয়ে গেছে।", sample: "নমুনা প্রশ্ন",
  guessCoach: "Guess Coach", gNone: "কোনো উত্তর নিয়ে নিশ্চিত না হলে পরীক্ষায় “আন্দাজে দিচ্ছি” বাটনে চাপুন। ৫টি আন্দাজের পর এখানে দেখতে পাবেন, আন্দাজে উত্তর দিয়ে আপনার লাভ হচ্ছে নাকি ক্ষতি।", gNet: "আন্দাজে দেওয়া {n}টি উত্তর থেকে আপনার নিট নম্বর {m}।", gKeep: "অন্তত একটি অপশন বাদ দিতে পারলে আন্দাজে উত্তর দিতে পারেন।", gNarrow: "শুধু দুটি অপশনের মধ্যে দ্বিধা থাকলে আন্দাজে উত্তর দিন।", gSkip: "অন্তত দুটি অপশন বাদ দিতে না পারলে প্রশ্নটি এড়িয়ে যান।", gWithout: "আন্দাজে উত্তর না দিলে আপনার নম্বর হতো {n}।", gSure: "নিশ্চিত উত্তরে সঠিক", gGuess: "আন্দাজে সঠিক", gEven: "{n}%-এর বেশি সঠিক হলে আন্দাজে লাভ হয়।",
  vaultTitle: "ভুলের খাতা", vaultIntro: "যেসব প্রশ্নের উত্তর ভুল হয়েছে বা দেননি, সেগুলো এখানে পাবেন। পরপর {n} বার ঠিক উত্তর দিলে প্রশ্নটি আয়ত্তের তালিকায় যাবে।", waiting: "বাকি আছে", mastered: "আয়ত্ত হয়েছে", retryNow: "আবার পরীক্ষা দিন", vaultEmpty: "এখানে এখনো কোনো প্রশ্ন নেই। পরীক্ষায় ভুল করলে বা উত্তর না দিলে সেই প্রশ্নগুলো এখানে পাবেন।", masteredEmpty: "এখনো কোনো প্রশ্ন আয়ত্ত হয়নি।", missed: "{n} বার ভুল", lockVault: "ফ্রি প্ল্যানেও ভুলগুলো জমা থাকে। Pro নিলে এই প্রশ্নগুলো নিয়ে যতবার ইচ্ছা পরীক্ষা দিতে পারবেন।",
  average: "গড়", best: "সর্বোচ্চ", exams: "পরীক্ষা", scoreNote: "ভুলের খাতার পরীক্ষাগুলো গড়, সর্বোচ্চ স্কোর বা গ্রাফে ধরা হয় না, কারণ প্রশ্নগুলো আপনি আগেই দেখেছেন।", trend: "স্কোরের গ্রাফ", accuracy: "{n}% সঠিক", lockProgress: "Pro প্যাকেজে বিষয়ভিত্তিক নম্বরের হিসাব, টার্গেটে পৌঁছানোর উপায়, দুর্বল টপিক এবং আন্দাজে উত্তরের বিশ্লেষণ দেখতে পাবেন।", history: "সব পরীক্ষা", pass: "পাস মার্ক", noData: "অগ্রগতি দেখতে অন্তত একটি পরীক্ষা দিন।",
  coachTitle: "এআই কোচ", coachIntro: "সাম্প্রতিক পরীক্ষার ফল, পড়ার অভ্যাস আর লক্ষ্য অনুযায়ী আগামী সাত দিনের পড়া সাজিয়ে নিন।", makePlan: "পড়ার রুটিন তৈরি করুন", newPlan: "প্ল্যান আপডেট করুন", weak: "আগে যেগুলো পড়বেন", strong: "যেগুলোতে আপনি ভালো", plan7: "৭ দিনের প্ল্যান", day: "দিন {n}", tactic: "পরীক্ষার কৌশল", lockCoach: "পরীক্ষার তারিখ ধরে পড়ার রুটিন, প্রশ্নের উত্তর আর ভুলের ব্যাখ্যা পেতে Pro নিন।", needData: "পড়ার রুটিন তৈরির জন্য আগে পরীক্ষায় অন্তত ১০টি প্রশ্নের উত্তর দিন।", takeExam: "পরীক্ষা দিন",
  name: "নাম", email: "ইমেইল", password: "পাসওয়ার্ড", newPassword: "নতুন পাসওয়ার্ড", currentPassword: "বর্তমান পাসওয়ার্ড", bcs: "টার্গেট বিসিএস", profile: "প্রোফাইল", subscription: "সাবস্ক্রিপশন", freePlan: "আপনি ফ্রি প্যাকেজ ব্যবহার করছেন।", proUntil: "Pro প্যাকেজের মেয়াদ {d} পর্যন্ত", extend: "মেয়াদ বাড়ান", period: "{a} থেকে {b}", payments: "পেমেন্ট", changePw: "পাসওয়ার্ড পরিবর্তন করুন", pwChanged: "পাসওয়ার্ড পরিবর্তন হয়েছে। অন্য সব ডিভাইস থেকে লগআউট করা হয়েছে।", pwRule: "কমপক্ষে ৮ ক্যারেক্টার, সঙ্গে অন্তত একটি অক্ষর ও একটি সংখ্যা।", haveAccount: "আগেই অ্যাকাউন্ট আছে?", noAccount: "অ্যাকাউন্ট নেই?", welcomeBack: "লগইন করুন", joinTitle: "ফ্রি অ্যাকাউন্ট খুলুন", language: "ভাষা",
  pricingTitle: "আপনার পছন্দের প্যাকেজ বেছে নিন", pricingIntro: "একবার পেমেন্ট করলেই পুরো মেয়াদের জন্য চালু। অটো-রিনিউ হয় না।", days: "মেয়াদ: {n} দিন", popular: "পুরো প্রিলি প্রস্তুতির জন্য উপযোগী", choose: "প্যাকেজটি নিন", freeCol: "ফ্রি", proCol: "Pro", perDay: "দিনে প্রায় {n} টাকা",
  checkout: "চেকআউট", testNote: "এটি একটি ডেমো পেমেন্ট। কোনো টাকা কাটা হবে না এবং কার্ড নম্বর, PIN বা OTP চাওয়া হবে না।", method: "পেমেন্ট মাধ্যম", code: "পার্টনার কোড (যদি থাকে)", apply: "অ্যাপ্লাই করুন", listPrice: "মূল্য", discount: "ডিসকাউন্ট", total: "সর্বমোট", toPay: "পেমেন্ট করুন", payTitle: "ডেমো পেমেন্ট", payPick: "পেমেন্টের ফলাফল কী হবে, সেটি বেছে নিন:", pay: "{n} টাকা পেমেন্ট করুন", payFail: "পেমেন্ট ব্যর্থ দেখান", payCancel: "পেমেন্ট বাতিল করুন", okTitle: "অভিনন্দন! আপনার Pro প্যাকেজ চালু হয়েছে", okText: "{d} পর্যন্ত সব ফিচার ব্যবহার করতে পারবেন।", failTitle: "পেমেন্ট সম্পন্ন হয়নি", failText: "আপনার কোনো টাকা কাটা হয়নি। আবার চেষ্টা করতে পারেন।", startMock: "পরীক্ষা দিন",
  heroTitle: "বিসিএস প্রিলির প্রস্তুতি", heroText: "সময় ধরে পরীক্ষা দিন। কোথায় নম্বর কাটা গেল দেখুন, তারপর ভুলগুলো আবার অনুশীলন করুন।", startFree: "বিনা খরচে শুরু করুন", tryOne: "একটি প্রশ্নের উত্তর দিয়ে দেখুন",
  plusOne: "সঠিক উত্তর: +১ নম্বর", minusHalf: "ভুল উত্তর: −০.৫ নম্বর", simply: "সহজ ব্যাখ্যা", nextQ: "পরবর্তী প্রশ্ন", yourScore: "আপনার স্কোর: {n}", keepScore: "স্কোর সেভ করুন", watch: "অ্যাপের ভিডিও দেখুন", newHere: "নতুন ব্যবহারকারী? দুই মিনিটের ভিডিওতে অ্যাপের সব ফিচার দেখে নিন।",
  tryTitle: "অ্যাকাউন্ট ছাড়াই ট্রাই করুন", miniTitle: "ফ্রি ডেমো পরীক্ষা", miniText: "১০টি বিষয় থেকে ১০টি প্রশ্ন, সময় ৫ মিনিট। আসল পরীক্ষার মতো নেগেটিভ মার্কিং, প্রশ্ন তালিকা ও রিভিউ অপশন আছে। পরীক্ষা শেষে ব্যাখ্যাসহ উত্তর দেখতে পাবেন।", miniStart: "ডেমো পরীক্ষা দিন", miniStartShort: "পরীক্ষা শুরু করুন", miniAgain: "আরেকটি ডেমো পরীক্ষা দিন", miniMissed: "{n}টি প্রশ্নের উত্তর ভুল হয়েছে বা দেননি। অ্যাকাউন্ট খুললে পরের পরীক্ষাগুলোর এমন প্রশ্ন আবার অনুশীলন করতে পারবেন।", miniPerfect: "সবগুলো উত্তর সঠিক! এবার ৩০ মিনিটে ৫০টি প্রশ্নের সংক্ষিপ্ত পরীক্ষা দিয়ে দেখুন।",
  guessTitle: "আন্দাজে উত্তর দেওয়া কি ঠিক?", guessText: "যে অপশনগুলো ভুল বলে নিশ্চিত, সেগুলো বাদ দিয়ে দেখুন।", crossOut: "{l} অপশন বাদ দিন", guessOdds: "আন্দাজে সঠিক হওয়ার সম্ভাবনা: {n} বারে ১ বার", guessMean: "প্রতি আন্দাজে গড়ে {m} নম্বর", guess0: "না জেনে আন্দাজে উত্তর দিলে নম্বর কমে। এ ক্ষেত্রে প্রশ্নটি এড়িয়ে যান।", guess1: "এ ক্ষেত্রে লাভ-ক্ষতি সমান। আরেকটি অপশন বাদ দিতে পারলে উত্তর দিন।", guess2: "এ ক্ষেত্রে আন্দাজে উত্তর দিতে পারেন, গড়ে নম্বর বাড়বে।", guess3: "একটি অপশনই বাকি আছে, এটিই সঠিক উত্তর।",
  walkTitle: "অ্যাপের ভিডিও গাইড", walkText: "দুই মিনিটের ভিডিওতে ভিজিটর, ফ্রি ব্যবহারকারী, Pro ব্যবহারকারী ও অ্যাডমিনের সব ফিচার দেখে নিন। যে অংশ দেখতে চান, সেটিতে ক্লিক করুন।",
  w1: "অ্যাকাউন্ট ছাড়া", w1t: "নমুনা প্রশ্ন, ফিচার তালিকা ও ডেমো পরীক্ষা", w2: "ফ্রি ব্যবহারকারী", w2t: "প্রশ্নব্যাংক, সার্চ, OMR শিটসহ সংক্ষিপ্ত পরীক্ষা, ফলাফল ও ভুলের খাতা", w3: "Pro ব্যবহারকারী", w3t: "BCS 200 মডেল টেস্ট, AI ব্যাখ্যা, কাস্টম কুইজ, চ্যালেঞ্জ, লক্ষ্য নম্বর ও AI Coach", w4: "অ্যাডমিন", w4t: "প্রশ্ন, ব্যবহারকারী, ফলাফল, পরীক্ষার নিয়ম ও প্যাকেজ",
  f1: "৩০ মিনিটে ৫০টি প্রশ্ন", f1t: "সংক্ষিপ্ত পরীক্ষা এক হাতে দেওয়ার উপযোগী করে তৈরি। ইন্টারনেট চলে গেলেও উত্তরগুলো ফোনে সেভ থাকে।",
  f2: "সঠিক টাইমার", f2t: "পরীক্ষার সময় সার্ভারে হিসাব হয়। পেজ রিফ্রেশ বা ফোন লক করলেও সময় ঠিক থাকে এবং সময় শেষে পরীক্ষা স্বয়ংক্রিয়ভাবে জমা হয়ে যায়।",
  f3: "ভুলগুলো আরেকবার দেখুন", f3t: "ভুল ও অনুত্তরিত প্রশ্নগুলো ভুলের খাতায় জমা থাকে। পরপর দুবার ঠিক উত্তর দিলে প্রশ্নটি আর এই তালিকায় থাকবে না।",
  f4: "আন্দাজে উত্তরের বিশ্লেষণ", f4t: "ভুল উত্তরে আধা নম্বর কাটা যায়। আন্দাজে উত্তর দিয়ে আপনার নম্বর বাড়ছে নাকি কমছে, Guess Coach তা হিসাব করে দেখায়।",
  f5: "সহজ ভাষায় AI ব্যাখ্যা", f5t: "AI Coach উদাহরণ দিয়ে বুঝিয়ে দেয় কোথায় ভুল হয়েছে। চাইলে সাত দিনের পড়ার রুটিনও করে দেয়।",
  footer: "এটি একটি স্বাধীন অনুশীলন অ্যাপ। বাংলাদেশ সরকারি কর্ম কমিশনের (PSC) সঙ্গে এর কোনো সম্পর্ক নেই।",
  shelvesTitle: "কোন অধ্যায়ে কী ভুল হয়েছে", shelvesHint: "বিষয় বেছে নিলে অধ্যায় ধরে প্রশ্ন দেখতে পারবেন।", vaultDone: "{b}টির মধ্যে {a}টি আয়ত্ত হয়েছে", retryN: "{n}টি প্রশ্ন নিয়ে আবার চেষ্টা করুন", retryMix: "{n}টি প্রশ্ন আবার দিন", seeQuestions: "প্রশ্নগুলো দেখুন", wrongN: "{n}টি ভুল", skippedN: "{n}টি অনুত্তরিত", waitingN: "{n}টি বাকি", allMastered: "সবগুলো আয়ত্ত হয়েছে",
  setsTitle: "আপনার জন্য বাছাই করা সেট", set_stubborn: "বারবার ভুল", set_stubborn_t: "তিনবার বা তার বেশি ভুল করা প্রশ্ন", set_almost: "প্রায় আয়ত্ত", set_almost_t: "আর একবার সঠিক উত্তর দিলেই আয়ত্ত হবে", set_skipped: "বাদ দেওয়া", set_skipped_t: "যে প্রশ্নগুলোর উত্তর দেননি", set_old: "রিভিশন দরকার", set_old_t: "এক সপ্তাহের বেশি সময় দেখা হয়নি", set_saved: "সেভ করা প্রশ্ন", set_saved_t: "আপনার সেভ করা বা রিভিউতে রাখা প্রশ্ন",
  showAnswer: "উত্তর দেখুন", unsave: "তালিকা থেকে সরান", savedEmpty: "এখনো কোনো প্রশ্ন সেভ করেননি। পরীক্ষায় “রিভিউতে রাখুন” বা প্রশ্নের পাশে “সেভ করুন” চাপলে প্রশ্নটি এখানে পাবেন।", runningOther: "ভুলের খাতা থেকে শুরু করা পরীক্ষাটি আগে শেষ করুন।", emptySet: "এখানে এখন কোনো প্রশ্ন নেই।",
  markNote: "পরীক্ষা শেষে প্রশ্নটি ভুলের খাতার “সেভ করা প্রশ্ন” অংশে পাবেন।", guessNote: "আন্দাজে উত্তর দিয়ে কত নম্বর পেলেন বা হারালেন, ফলাফলে আলাদা করে দেখবেন।",
  sources: "রেফারেন্স ও বিস্তারিত", sourcesNote: "রেফারেন্সগুলো আমাদের টিম যাচাই করে যুক্ত করেছে, AI নয়।", searchMore: "{p}-তে সার্চ করুন",
  wonLost: "নম্বরের হিসাব", rightPlus: "{n}টি সঠিক", wrongMinus: "{n}টি ভুল", emptyZero: "{n}টি অনুত্তরিত", ifEmpty: "ভুল উত্তরের জন্য {n} নম্বর কাটা গেছে। ওই প্রশ্নগুলো এড়িয়ে গেলে আপনার নম্বর হতো {m}।", noLoss: "ভুল উত্তরের জন্য কোনো নম্বর কাটা যায়নি। চমৎকার!", tempo: "মোট সময় লেগেছে {m} মিনিট, প্রতি প্রশ্নে গড়ে {s} সেকেন্ড। আসল পরীক্ষায় প্রতি প্রশ্নে সময় {r} সেকেন্ড।",
  sortLost: "বেশি নম্বর কাটা", sortSyllabus: "সিলেবাস অনুযায়ী", inReal: "আসল পরীক্ষায় {n} নম্বর", gotMarks: "{b} নম্বরের মধ্যে {a}", biggestLoss: "সবচেয়ে বেশি নম্বর হারিয়েছেন {s} বিষয়ে: {n}।", allRight: "সবগুলো উত্তর সঠিক হয়েছে।", before: "আগে {n}%", wasBefore: "আগের পরীক্ষাগুলোর গড়: {n}%", seeMistakes: "ভুলগুলো দেখুন: {n}টি", practise: "এই বিষয়ে অনুশীলন করুন", practiseTopic: "অনুশীলন করুন", openVault: "ভুলের খাতায় দেখুন", lostHere: "{n} নম্বর কম পেয়েছেন", topicsHere: "এই বিষয়ের টপিকসমূহ",
  legendRight: "সঠিক", legendWrong: "ভুল", legendEmpty: "বাদ দিন", legendBefore: "আপনার আগের গড়", weakIntro: "যে টপিকে সবচেয়ে বেশি নম্বর কাটা গেছে, সেটি তালিকার শুরুতে।", noWeak: "এই পরীক্ষায় আপনার কোনো দুর্বল টপিক পাওয়া যায়নি।",
  markedTitle: "রিভিউতে রাখা প্রশ্ন", markedText: "আপনি {n}টি প্রশ্ন রিভিউতে রেখেছিলেন, এর মধ্যে {r}টির উত্তর সঠিক। সবগুলো প্রশ্ন ভুলের খাতায় সেভ করা আছে।", markedNone: "এই পরীক্ষায় কোনো প্রশ্ন রিভিউতে রাখেননি। পরে আবার দেখতে চাইলে পরীক্ষার সময় “রিভিউতে রাখুন” চাপুন।", showMarked: "রিভিউতে রাখা", showGuessed: "আন্দাজে দেওয়া", allSubjects: "সব বিষয়",
  ifToday: "আজ পরীক্ষা হলে সম্ভাব্য নম্বর", outOf: "২০০-এর মধ্যে", range: "সম্ভাব্য নম্বর {a} থেকে {b}", rangeNote: "আপনার শেষ ২০টি পরীক্ষা ও সিলেবাসের মানবণ্টন অনুযায়ী হিসাব করা।", rangeSome: "১০টি বিষয়ের মধ্যে {n}টির তথ্য পাওয়া গেছে। বাকি বিষয়গুলোতে নম্বর শূন্য ধরা হয়েছে।", rideAsk: "শেষ মডেল টেস্টে ২০০ নম্বরের মধ্যে কত পেয়েছিলেন?", simpleNote: "আপনার গড় স্কোর থেকে আনুমানিক হিসাব। Pro প্যাকেজে সিলেবাসের মানবণ্টন অনুযায়ী বিষয়ভিত্তিক হিসাব পাবেন।", yourStation: "আপনার বর্তমান অবস্থান", nextStation: "টার্গেটে পৌঁছাতে আরও {n} নম্বর প্রয়োজন।", goalStation: "আপনার টার্গেট", lineNote: "মেট্রোরেলের MRT-6 লাইনের প্রতিটি স্টেশন এখানে ১০ নম্বর বোঝায়। অনেক কোচিং সেন্টার ১২০ নম্বরকে নিরাপদ মনে করে, তবে PSC কোনো নির্দিষ্ট কাট মার্ক প্রকাশ করে না।", arrived: "অভিনন্দন! আপনি টার্গেটে পৌঁছে গেছেন।", allStations: "সব স্টেশন",
  numbers: "এক নজরে আপনার প্রস্তুতি", answeredQ: "উত্তর দেওয়া প্রশ্ন", hours: "মোট অনুশীলন (ঘণ্টা)", lost: "ভুল উত্তরে কাটা নম্বর", pace: "প্রতি প্রশ্নে গড় সময় (সেকেন্ড)", streakDays: "টানা অনুশীলন (দিন)", paceOk: "আসল পরীক্ষায় {n} সেকেন্ড",
  calendar: "পড়ার ক্যালেন্ডার", calendarText: "গত ১২ সপ্তাহে {n} দিন পরীক্ষা দিয়েছেন।", dayInfo: "{d}: {n}টি প্রশ্ন, {m} মিনিট", dayNone: "{d} তারিখে পড়া বা পরীক্ষার হিসাব নেই", less: "কম", more: "বেশি",
  planner: "লক্ষ্য পূরণে কী পড়বেন", plannerText: "২০০ নম্বরের মধ্যে কত পেতে চান, ঠিক করুন। আগের উত্তর আর সিলেবাসে প্রতিটি বিষয়ের নম্বর ধরে এই হিসাব করা হয়েছে।",
  stakeTitle: "২০০ নম্বরের বিষয়ভিত্তিক হিসাব", stakeText: "আজ আসল পরীক্ষা হলে ২০০ নম্বরের মধ্যে আপনি প্রায় {a} পেতেন এবং প্রায় {b} হারাতেন।", untested: "এখনো অনুশীলন করেননি",
  topicMap: "কোন টপিকগুলো আগে পড়বেন", topicMapText: "আপনার উত্তর বিশ্লেষণ করে টপিকগুলো সাজানো হয়েছে। প্রথম তালিকা থেকে শুরু করুন।", topicsEarly: "এখনো কোনো দুর্বল টপিক নিশ্চিতভাবে চিহ্নিত করা যায়নি। আরও পরীক্ষা দিলে তালিকাটি আরও নির্ভুল হবে।", met: "{b}টির মধ্যে {a}টি সঠিক", moreTopics: "সব {n}টি দেখুন", fewTopics: "কম দেখুন",
  whyGuess: "আন্দাজে উত্তর দেবেন, নাকি স্কিপ করবেন?", whyGuessText: "সঠিক উত্তরে ১ নম্বর যোগ হয়, ভুল উত্তরে ০.৫ নম্বর কাটা যায়। কোনো অপশন বাদ না দিয়ে আন্দাজে উত্তর দিলে গড়ে নম্বর কমে, আর দুটি অপশন বাদ দিতে পারলে বাড়ে। ২০০ প্রশ্নের পরীক্ষায় এই পার্থক্য ফলাফল বদলে দিতে পারে।",
  labUnsure: "যতগুলো প্রশ্নে আপনি নিশ্চিত নন", labRule: "যতগুলো অপশন বাদ দিতে পারেন", labResult: "আন্দাজে উত্তর দিলে সম্ভাব্য নম্বর", labVerdict0: "প্রশ্নগুলো এড়িয়ে যান।", labVerdict1: "লাভ-ক্ষতি সমান।", labVerdict2: "আন্দাজে উত্তর দিতে পারেন, নম্বর বাড়বে।", yourGuesses: "আপনার আন্দাজে উত্তরের ফলাফল",
  today: "আজ", missionsTitle: "আজকের পড়া", missionsDone: "{b}টির মধ্যে {a}টি শেষ", m_vault: "{s} · আগের {n}টি প্রশ্ন আবার দেখুন", m_vault_t: "কোথায় ভুল হয়েছিল মনে করার চেষ্টা করুন। তারপর আবার উত্তর দিন।", m_practice: "{s} · অনুশীলন", m_practice_t: "এই বিষয়ে সবচেয়ে বেশি নম্বর হারিয়েছেন।", m_practice_new: "কোন বিষয়গুলো আরেকবার পড়তে হবে, দেখে নিন।", m_run: "সময় ধরে অনুশীলন করুন", m_run_t: "সময়ের মধ্যে কতগুলো উত্তর দিতে পারেন দেখুন।", m_mock: "শুক্রবারের পূর্ণাঙ্গ মক টেস্ট", m_mock_t: "সব বিষয় মিলিয়ে প্রস্তুতি যাচাই করুন।", doneToday: "সম্পন্ন", allDone: "আজকের সব কাজ সম্পন্ন হয়েছে। অভিনন্দন!",
  weekPlan: "আপনার ৭ দিনের প্ল্যান", planMade: "তৈরি হয়েছে: {d}", tick: "সম্পন্ন", dayDone: "৭ দিনের মধ্যে {a} দিন সম্পন্ন", shelfTitle: "কী পড়বেন, কীভাবে পড়বেন", shelfText: "প্রতিটি বিষয়ে আপনার অবস্থান, পড়ার নিয়ম এবং প্রয়োজনীয় বই ও ওয়েবসাইট।", freeLinks: "ফ্রি ওয়েবসাইট", books: "বই", examDay: "পরীক্ষার দিন",
  goodMorning: "শুভ সকাল, {name}", goodNoon: "কেমন আছেন, {name}?", goodEvening: "শুভ সন্ধ্যা, {name}", saying: "আজকের পাঠ", mixOf: "১০টি বিষয় থেকে, সিলেবাসের মানবণ্টন অনুযায়ী",
  onRoute: "আপনার প্রস্তুতি কতদূর?", seeProgress: "বিস্তারিত অগ্রগতি দেখুন", nextStop: "পরবর্তী স্টেশন: {s}", rideText: "প্রতিটি সঠিক উত্তরে আপনি এক ধাপ এগিয়ে যাবেন।",
  c_read: "আগের বিসিএসের সব প্রশ্ন উত্তরসহ পড়া", c_fun: "স্ট্রিক, ব্যাজ ও লিডারবোর্ড", c_basic: "স্কোর, বিষয়ভিত্তিক ফলাফল ও উত্তর রিভিউ", c_vault: "ভুলের খাতা থেকে পরীক্ষা", c_deep: "নম্বরের বিশ্লেষণ, টার্গেট প্ল্যানার, দুর্বল টপিক ও Guess Coach", c_ai: "ব্যক্তিগত পড়ার রুটিন, AI Coach ও AI ব্যাখ্যা", yes: "আছে", no: "নেই", perDayN: "দিনে {n}টি", freeDaily: "প্রতিদিন যা যা ফ্রি পাবেন",
  theme: "লাইট বা ডার্ক মোড",
  unknownMarks: "যে বিষয়গুলো এখনো অনুশীলন করেননি, সেগুলোতে আরও {n} নম্বর আছে।", oneSquare: "প্রতিটি ঘর আসল পরীক্ষার ১ নম্বর বোঝায়।", getL: "পাবেন", loseL: "হারাবেন", openL: "এখনো অনুশীলন করেননি", youGet: "পাবেন {n}", youLose: "হারাবেন {n}",
  startHere: "এই বিষয় থেকে শুরু করুন, নম্বর বাড়ানোর সুযোগ সবচেয়ে বেশি", wantMarks: "লক্ষ্য নম্বর", routeNow: "এখন পরীক্ষা দিলে প্রায় {a} নম্বর পেতেন। আরও {b} নম্বর প্রয়োজন।", routeReached: "এখন পরীক্ষা দিলেই প্রায় {a} নম্বর পেতেন। আরও বেশি নম্বরের টার্গেট নিতে পারেন।", routeTitle: "কোন বিষয়ে কতটা উন্নতি দরকার", routeText: "প্রতি ১০টি প্রশ্নে এখন কয়টি ঠিক হচ্ছে আর লক্ষ্য কত, পাশাপাশি দেখুন। + বা − চাপলে মোট নম্বরের হিসাব বদলাবে।", nowTen: "এখন ১০টিতে {n}টি",
  goalTen: "লক্ষ্য ১০টিতে {n}টি", plusMarks: "+{n} নম্বর", oneMore: "{s}: একটি বেশি সঠিক", oneLess: "{s}: একটি কম সঠিক", otherSubjects: "অন্যান্য বিষয় পরিবর্তন করুন", makes: "এভাবে এগোলে ২০০-তে প্রায় {n} নম্বর পাবেন।", tooHigh: "সব বিষয়ে ১০টির মধ্যে ৯টি সঠিক করলেও প্রায় {n} নম্বর পাবেন।",
  saveTarget: "টার্গেট সেভ করুন", targetSaved: "টার্গেট সেভ হয়েছে। AI Coach এখন {n} নম্বর ধরে প্ল্যান তৈরি করবে।", g_weak: "আগে পড়ুন", g_weak_t: "এই টপিকগুলোতে অর্ধেকের কম উত্তর সঠিক হয়েছে।", g_fair: "আরও অনুশীলন করুন", g_fair_t: "এই টপিকগুলোতে ৫০% থেকে ৭৫% উত্তর সঠিক হয়েছে।", g_strong: "ভালো প্রস্তুতি",
  g_strong_t: "৭৫% বা তার বেশি উত্তর সঠিক। মাঝে মাঝে রিভিশন দিলেই চলবে।", g_new: "আরও তথ্য প্রয়োজন", g_new_t: "এই টপিকগুলোর মাত্র একটি বা দুটি প্রশ্নের উত্তর দিয়েছেন।",
  pastTitle: "বিগত বিসিএসের প্রশ্নব্যাংক", pastPitch: "বিগত বিসিএস পরীক্ষায় আসা তথ্যের ওপর MCQ", pastIntro: "{a} থেকে {b} বিসিএস প্রিলিমিনারিতে আসা তথ্যের ওপর {n}টি MCQ। প্রশ্ন, অপশন ও ব্যাখ্যা আমাদের নিজস্ব ভাষায় লেখা।", bcsTag: "{n} বিসিএস", pastTagNote: "তথ্যটি {n} বিসিএসে এসেছিল। প্রশ্নটি আমাদের নিজস্ব ভাষায় লেখা।", pastMix: "সব বিসিএস মিলিয়ে কুইজ", pastByExam: "বিসিএস অনুযায়ী",
  pastRight: "{b}টির মধ্যে {a}টি সঠিক হয়েছে", asCards: "ফ্ল্যাশকার্ডে পড়ুন", pastRunning: "বিগত বিসিএসের একটি পরীক্ষা চলমান আছে। আগে সেটি শেষ করুন।",
  pastNav: "প্রশ্নব্যাংক", morePractice: "আরও অনুশীলন", rapidShort: "এক মিনিটে যত বেশি সঠিক উত্তর", matchShort: "প্রশ্নের সঙ্গে সঠিক উত্তর মেলান",
  play: "কুইক অনুশীলন", playIntro: "হাতে কয়েক মিনিট সময় থাকলে ফ্ল্যাশকার্ড বা ছোট গেম দিয়ে ঝালিয়ে নিন। এগুলোর ফল আপনার গড় স্কোরে যোগ হয় না।", cardsTitle: "ফ্ল্যাশকার্ড", cardsText: "প্রশ্ন পড়ে উত্তর ভাবুন, তারপর কার্ড উল্টে মিলিয়ে নিন। যেগুলো পারেননি সেগুলো পরদিন আবার আসবে, যেগুলো পেরেছেন সেগুলো কয়েক দিন পরে।", rapidTitle: "৬০ সেকেন্ডের কুইজ", rapidText: "প্রতিটি প্রশ্নের সঙ্গে একটি উত্তর দেওয়া থাকবে। উত্তরটি সঠিক নাকি ভুল, বলুন। সময় ৬০ সেকেন্ড।", matchTitle: "উত্তর মেলান",
  matchText: "প্রতিটি প্রশ্নের সঙ্গে তার সঠিক উত্তর মেলান। মোট তিনটি রাউন্ড, যত দ্রুত পারেন শেষ করুন।", dueN: "আজ {n}টি কার্ড রিভিশন বাকি", dueNone: "আজ কোনো কার্ড রিভিশন বাকি নেই। নতুন কার্ড শিখতে পারেন।", boxesTitle: "আপনার কার্ডের অগ্রগতি", boxesText: "উত্তর পারলে কার্ডটি পরের ধাপে যায় এবং আরও কয়েক দিন পরে আসে। না পারলে আবার প্রথম ধাপ থেকে শুরু হয়।", afterDays: "{n} দিন পর", afterDay: "পরদিন",
  deckMix: "সব মিলিয়ে", deckMistakes: "যেসব প্রশ্নে ভুল করেছি থেকে", deckPast: "বিগত বিসিএস থেকে", knew: "পেরেছি", forgot: "পারিনি", backTomorrow: "কার্ডটি আগামীকাল আবার আসবে।", backIn: "কার্ডটি {n} দিন পর আবার আসবে।",
  cardKeys: "কার্ড উল্টাতে Space চাপুন। পারলে ডান অ্যারো, না পারলে বাম অ্যারো।", cardSwipe: "পারলে ডানে, না পারলে বামে সোয়াইপ করুন।", deckDone: "{b}টি কার্ডের মধ্যে {a}টি পেরেছেন।", deckDoneText: "যেগুলো পারেননি সেগুলো আগামীকাল আবার আসবে।", moreCards: "আরও কার্ড", deckEmpty: "এখানে এখন কোনো কার্ড নেই।", quit: "শেষ করুন",
  isIt: "এই উত্তরটি কি সঠিক?", sayYes: "সঠিক", sayNo: "ভুল", startClock: "শুরু করুন", gameRule: "আসল পরীক্ষার মতোই সঠিক হলে +১, ভুল হলে −০.৫।", points: "{n} পয়েন্ট", rapidSum: "{a}টি সঠিক, {b}টি ভুল",
  inARow: "টানা {n}টি সঠিক", bestHere: "এই ডিভাইসে সর্বোচ্চ: {n}", newBest: "নতুন রেকর্ড!", playAgain: "আবার খেলুন", lookAgain: "এই প্রশ্নগুলো আবার দেখে নিন", board: "রাউন্ড {a}/{b}", matchHow: "প্রথমে একটি প্রশ্ন, তারপর তার উত্তরে ট্যাপ করুন।",
  matchDone: "{s} সেকেন্ডে সবগুলো মিলিয়েছেন", wrongTries: "ভুল হয়েছে: {n} বার", bestTime: "এই ডিভাইসে সেরা সময়: {n} সেকেন্ড", gameEmpty: "এখন খেলার মতো পর্যাপ্ত প্রশ্ন নেই। আগে চলমান পরীক্ষাটি শেষ করুন।", allPlay: "সব কুইক অনুশীলন",
  goalTitle: "আপনার টার্গেট", goalText: "এই তথ্যগুলোর ভিত্তিতে AI Coach আপনার পড়ার রুটিন তৈরি করবে। যেকোনো সময় পরিবর্তন করতে পারবেন।", examDate: "পরীক্ষার তারিখ", examDateHint: "PSC এখনো তারিখ ঘোষণা না করলে ফাঁকা রাখুন।", dailyMinutes: "প্রতিদিন পড়ার সময় (মিনিট)", dailyHint: "১৫ থেকে ৬০০", targetScore: "লক্ষ্য নম্বর",
  targetHint: "৪০ থেকে ২০০। অনেকে ১২০ নম্বরকে নিরাপদ মনে করেন।", daysLeft: "আর {n} দিন বাকি", examToday: "আজ আপনার পরীক্ষা। শুভকামনা রইল!", goalChanged: "নতুন লক্ষ্য সংরক্ষিত হয়েছে। এবার পড়ার রুটিন বদলে নিন।", findingsTitle: "আপনার প্রস্তুতির বিশ্লেষণ", findingsText: "আপনার শেষ ২০টি পরীক্ষার ভিত্তিতে তৈরি। যেটিতে সবচেয়ে বেশি নম্বর কাটা যাচ্ছে, সেটি আগে দেখানো হয়েছে।", lv_good: "ভালো",
  lv_watch: "উন্নতি দরকার", lv_bad: "নম্বর কমছে", howTo: "যেভাবে পড়বেন", weakTopics: "যে টপিকগুলো আগে পড়বেন", gainNote: "এই বিষয়ে আরও ১০% উত্তর সঠিক হলে প্রায় {n} নম্বর বাড়বে।", dayMinutes: "{n} মিনিট", openCards: "ফ্ল্যাশকার্ড খুলুন",
  askTitle: "AI Coach-কে প্রশ্ন করুন", askText: "আপনার প্রস্তুতি আর ফলাফল নিয়ে প্রশ্ন করুন। উত্তর দিতে Google Gemini ব্যবহার করা হতে পারে। ব্যক্তিগত তথ্য লিখবেন না।", askLabel: "আপনার প্রশ্ন", askSend: "প্রশ্ন করুন", ask1: "আজ কী পড়ব?", ask2: "কোন বিষয় আগে পড়ব?", ask3: "আন্দাজে উত্তর দেওয়া কি ঠিক হবে?",
  ask4: "পড়া মনে রাখব কীভাবে?", ask5: "দ্রুত উত্তর দেব কীভাবে?", m_cards: "{n}টি ফ্ল্যাশকার্ড দেখে নিন", m_cards_t: "আজ আরও {n}টি কার্ড দেখা বাকি।", m_cards_new: "কয়েক মিনিটে আগের পড়া ঝালিয়ে নিন।", f6: "ফ্ল্যাশকার্ড ও বিগত বিসিএসের প্রশ্ন", f6t: "ফ্ল্যাশকার্ডে পড়া ঝালিয়ে নিন, ৬০ সেকেন্ডের কুইজ খেলুন এবং ২৭তম থেকে ৫০তম বিসিএসে আসা তথ্যের ওপর অনুশীলন করুন।",
  c_cards: "ফ্ল্যাশকার্ড", c_rounds: "কুইজ গেম",
  moreNav: "আরও", pastTab: "প্রশ্ন", moreTitle: "মেনু", ranking: "লিডারবোর্ড", streakNav: "নিয়মিত পড়া", features: "ফিচার", walkNav: "ভিডিও", firstNav: "হোম", groupLearn: "পড়া ও অনুশীলন", groupMe: "আমার প্রস্তুতি", groupApp: "অন্যান্য", proBoxTitle: "সব ফিচার আনলক করুন", proBoxText: "BCS 200 মডেল টেস্ট, ভুলের খাতার পরীক্ষা এবং AI Coach।",
  dayWorked: "অনুশীলন করেছেন", dayFree: "অনুশীলন করেননি", dayComing: "সামনের দিন", streakBig: "দিন ধরে পড়ছেন", streakStart: "আজ থেকেই শুরু করুন", streakToday: "আজ পড়েছেন। কালও একটু সময় রাখুন।", readyFirst: "শুরুতে ১০টি প্রশ্নের উত্তর আর ব্যাখ্যা পড়ে দেখুন।", streakOpen: "আজ ১০টি প্রশ্ন পড়ুন, ১০টি ফ্ল্যাশকার্ড দেখুন বা একটি কুইজ শেষ করুন।",
  streakRule: "দিনে যেকোনো একটি করলেই দিনটি গোনা হবে। ১০টি আলাদা প্রশ্ন অনুশীলন করুন, একটি পরীক্ষা দিন, ১০টি ফ্ল্যাশকার্ড দেখুন বা একটি কুইজ খেলুন। ঢাকার সময় রাত ১২টায় নতুন দিন শুরু হয়।", longest: "একটানা সবচেয়ে বেশি দিন", totalDays: "মোট যত দিন পড়েছেন", nextBadge: "আর {n} দিন পর পরবর্তী ব্যাজ", badges: "ব্যাজ", badgeOpen: "এখনো পাননি", shareStreak: "শেয়ার করুন", shareText: "বিসিএস প্রস্তুতিতে আমার {n} দিনের স্ট্রিক চলছে!", copied: "লিংক কপি হয়েছে", thisWeek: "এই সপ্তাহ", seeAll: "সব দেখুন",
  boardIntro: "প্রতি সপ্তাহে নতুন করে র‍্যাংকিং শুরু হয়। নিয়মিত পরীক্ষা দিন এবং অন্যদের তুলনায় আপনার অবস্থান দেখুন।", boardPeriod: "সময়", period_week: "এই সপ্তাহ", period_last: "গত সপ্তাহ", period_month: "এই মাস", boardWho: "পরীক্ষার্থী", boardAll: "সবাই", boardMine: "{n} বিসিএস", boardRuleTitle: "পয়েন্ট কীভাবে হিসাব হয়?", boardRule: "প্রতিটি প্রশ্নে আপনার সর্বশেষ উত্তরটি হিসাব করা হয়। সঠিক উত্তরে +১, ভুল উত্তরে −০.৫ পয়েন্ট। একই প্রশ্ন আবার সঠিক করলে পয়েন্ট বাড়ে না, তবে আগের ভুল শুধরে নিলে বাড়ে।",
  boardPrivacy: "অন্যরা শুধু আপনার নামের প্রথম অংশ ও শেষ নামের একটি অক্ষর দেখতে পাবেন।", hideMe: "লিডারবোর্ড থেকে আমাকে লুকান", showMe: "লিডারবোর্ডে আমাকে দেখান", hiddenNote: "আপনি লিডারবোর্ড থেকে লুকানো আছেন। অন্যরা আপনার পয়েন্ট দেখতে পাচ্ছেন না।", myRank: "আপনার অবস্থান: {n}", gapUp: "পরবর্তী অবস্থানে যেতে আরও {n} পয়েন্ট প্রয়োজন", topPlace: "আপনি প্রথম স্থানে আছেন।", noPoints: "এখনো আপনার কোনো পয়েন্ট নেই। একটি পরীক্ষা দিলেই লিডারবোর্ডে নাম উঠবে।", boardEmpty: "এই সময়ে এখনো কেউ পয়েন্ট পাননি।", getPoints: "পরীক্ষা দিন", learnersN: "{n} জন পরীক্ষার্থী", you: "আপনি", bestNow: "এই সপ্তাহের শীর্ষ ৩",
  paperHad: "প্রশ্নপত্রে মোট {n}টি প্রশ্ন ছিল।", byYear: "বিসিএস অনুযায়ী", byTopicTab: "টপিক অনুযায়ী", qN: "মোট {n}টি প্রশ্ন", timedTitle: "পরীক্ষা দিন", timedText: "যতগুলো প্রশ্নের উত্তর দিতে চান, বেছে নিন।", timedSome: "{n}টি প্রশ্নের পরীক্ষা", timedAll: "সম্পূর্ণ {n}টি প্রশ্নের পরীক্ষা", readTitle: "ব্যাখ্যাসহ প্রশ্নোত্তর", readFree: "সবার জন্য ফ্রি, কোনো লিমিট নেই।", readHint: "উত্তর বেছে নিলে ব্যাখ্যা দেখতে পাবেন।", allOpen: "সব উত্তর দেখুন", allClosed: "সব উত্তর লুকান", toBank: "প্রশ্নব্যাংকে ফিরে যান",
  pastHow: "৩৪তম বিসিএস পর্যন্ত প্রিলিমিনারিতে ১০০টি প্রশ্ন থাকত, ৩৫তম থেকে ২০০টি। চিকিৎসক ও শিক্ষকদের বিশেষ বিসিএসের প্রশ্ন এখানে নেই।", rightNow: "ঠিক হয়েছে!", notRight: "ভুল উত্তর। সঠিক উত্তর {l}।",
  modelPitch: "প্রিলির মতো সময় ধরে পুরো প্রশ্নপত্রের উত্তর দিন।",
  featuresTitle: "অ্যাপের সব ফিচার", featuresText: "যেটি ব্যবহার করতে চান, সেটি বেছে নিন।", forAll: "অ্যাকাউন্ট ছাড়াই", forFree: "ফ্রি", forPro: "Pro", featuresN: "মোট {n}টি ফিচার",
  walkPageTitle: "দুই মিনিটে পুরো অ্যাপ দেখে নিন", lookAround: "আরও দেখুন", featuresShort: "কোন ফিচার কার জন্য, এক পেজে দেখে নিন।", walkShort: "ফ্রি, Pro ও অ্যাডমিন অংশের দুই মিনিটের ভিডিও।", pastShort: "২৭তম থেকে ৫০তম, মোট ১৯টি বিসিএসের প্রশ্ন ব্যাখ্যাসহ।",
  searchNav: "সার্চ", searchTitle: "প্রশ্ন খুঁজুন", searchLabel: "শব্দ, নাম বা বিষয় লিখুন", searchHint: "পুরো প্রশ্ন মনে না থাকলে কয়েকটি শব্দ লিখে দেখুন।", searchGo: "খুঁজুন", searchTry: "যেমন", searchFound: "“{q}” দিয়ে {n}টি প্রশ্ন পাওয়া গেছে", searchNone: "“{q}” লিখে কোনো প্রশ্ন পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন।", searchPast: "প্রশ্ন খুঁজুন",
  saveIt: "সেভ করুন", savedIt: "সেভ করা আছে", savedNote: "সেভ করা প্রশ্ন ভুলের খাতায় পাবেন।",
  quizNav: "কাস্টম কুইজ", quizTitle: "কাস্টম কুইজ তৈরি করুন", quizIntro: "কোন বিষয় থেকে কতটি প্রশ্ন চান আর প্রতিটির জন্য কত সময় নেবেন, ঠিক করে নিন।", quizFrom: "প্রশ্নের ধরন", q_all: "সব প্রশ্ন", q_past: "বিগত বিসিএসের প্রশ্ন", q_new: "নতুন প্রশ্ন", q_mistakes: "যেসব প্রশ্নে ভুল করেছি", q_saved: "সেভ করা প্রশ্ন", quizSubjects: "বিষয়", quizSubjectsHint: "কোনো বিষয় বেছে না নিলে সব বিষয় থেকেই প্রশ্ন আসবে।", quizCount: "প্রশ্নসংখ্যা", quizPace: "প্রতি প্রশ্নে সময়",
  pace_fast: "{n} সেকেন্ড (দ্রুত)", pace_exam: "{n} সেকেন্ড (আসল পরীক্ষার মতো)", pace_calm: "{n} সেকেন্ড (ধীরে)", quizSum: "{q}টি প্রশ্ন, সময় {m} মিনিট", quizStart: "কুইজ শুরু করুন", quizPro: "ফ্রি প্ল্যানে কুইজে সর্বোচ্চ {n}টি প্রশ্ন নিতে পারবেন।", quizRunning: "একটি কুইজ এখনো শেষ হয়নি।", quizShort: "আপনার পছন্দ অনুযায়ী যথেষ্ট প্রশ্ন না থাকলে কুইজ ছোট হবে।", quizPitch: "বিষয় আর সময় নিজেই ঠিক করুন।",
  challengeNav: "চ্যালেঞ্জ", challengeTitle: "বন্ধুকে চ্যালেঞ্জ করুন", challengeIntro: "কয়টি প্রশ্ন আর কোন অধ্যায় থেকে চান, বেছে নিন। তারপর বন্ধুকে লিংক পাঠান। বেশি নম্বর পেলে জিতবেন। নম্বর সমান হলে কম সময়ে যিনি শেষ করেছেন, তিনি জিতবেন।", challengeNew: "নতুন চ্যালেঞ্জ", challengeMake: "চ্যালেঞ্জ তৈরি করুন", challengeMine: "আপনার চ্যালেঞ্জ", challengeNone: "এখনো কাউকে চ্যালেঞ্জ করেননি।", challengeBy: "{name} আপনাকে চ্যালেঞ্জ করেছেন", challengeYours: "আপনার তৈরি চ্যালেঞ্জ", challengeFacts: "{q}টি প্রশ্ন, সময় {m} মিনিট", challengeOpen: "{d} পর্যন্ত অংশ নেওয়া যাবে", challengeClosed: "চ্যালেঞ্জের সময় শেষ হয়ে গেছে।",
  challengePlay: "পরীক্ষা শুরু করুন", challengeGoOn: "পরীক্ষা চালিয়ে যান", challengeSend: "লিংক শেয়ার করুন", challengeText: "আমার চেয়ে বেশি নম্বর পাবেন?", challengeLink: "লিংক", challengePlayers: "অংশগ্রহণকারী", challengePlayersN: "{n} জন অংশ নিয়েছেন", challengeWait: "আপনার পরীক্ষা শেষ হলে সবার স্কোর দেখতে পাবেন।", challengeAlone: "এখনো কেউ অংশ নেননি। বন্ধুর সঙ্গে লিংকটি শেয়ার করুন।", challengePlaying: "পরীক্ষা চলছে", challengeDone: "সম্পন্ন", challengeSeconds: "{m} মিনিট {s} সেকেন্ড", challengeWon: "অভিনন্দন, আপনি এগিয়ে আছেন!", challengePlace: "আপনার অবস্থান: {n}", challengeSee: "বন্ধুদের সঙ্গে আপনার স্কোর মিলিয়ে দেখুন", challengeGone: "চ্যালেঞ্জটি খুঁজে পাওয়া যায়নি। লিংকটি ঠিক আছে কি না দেখে নিন, অথবা নতুন চ্যালেঞ্জ তৈরি করুন।", challengeJoin: "চ্যালেঞ্জ গ্রহণ করুন", challengeFree: "অংশ নিতে একটি ফ্রি অ্যাকাউন্ট প্রয়োজন।", challengeRival: "নতুন চ্যালেঞ্জ দিন", challengePitch: "একই প্রশ্নে কে কত পেলেন দেখুন।", challengeOther: "আপনার আরেকটি চ্যালেঞ্জ চলমান আছে। আগে সেটি শেষ করুন।",
  resultsNav: "সব ফলাফল", resultsTitle: "আপনার সব পরীক্ষার ফলাফল", resultsKind: "পরীক্ষার ধরন", resultsNone: "এই ফিল্টারে কোনো ফলাফল পাওয়া যায়নি।", resultsAll: "সব পরীক্ষা", resultsSee: "সব ফলাফল দেখুন",
  sheetNumbers: "তালিকা", sheetOmr: "OMR শিট", sheetHint: "উত্তর দিতে বৃত্তে চাপুন। প্রশ্ন পড়তে তার নম্বরে চাপুন।", sheetRow: "প্রশ্ন {n}", ahead: "{n}% পরীক্ষার্থীর চেয়ে এগিয়ে আছেন",
  faqNav: "জিজ্ঞাসা", faqTitle: "সচরাচর জিজ্ঞাসা", faqIntro: "পরীক্ষা, মার্কিং, প্যাকেজ ও অ্যাকাউন্ট নিয়ে সাধারণ প্রশ্নের উত্তর।", faqFind: "প্রশ্ন সার্চ করুন", faqNone: "কোনো উত্তর পাওয়া যায়নি। অন্য শব্দ দিয়ে সার্চ করুন।", faqMore: "সব প্রশ্নের উত্তর দেখুন", faqShort: "সচরাচর জিজ্ঞাসা",
};
export const dictionaries = { en, bn }; // exported for the test that compares both

// Exam names have a fixed Bangla version. In English the admin's title is used.
const modesBn: Record<Mode, string> = { full_mock: "পূর্ণাঙ্গ মক টেস্ট", quick_run: "সংক্ষিপ্ত পরীক্ষা", daily_practice: "দৈনিক অনুশীলন", past_bcs: "বিগত বিসিএসের প্রশ্ন", vault_retry: "ভুলের খাতা", model_test: "বিসিএস মডেল টেস্ট", custom: "কাস্টম কুইজ", challenge: "চ্যালেঞ্জ" };
const modesEn: Record<Mode, string> = { full_mock: "Full Mock Exam", quick_run: "Quick Commute Run", daily_practice: "Daily Practice", past_bcs: "Past BCS Practice", vault_retry: "Mistake Vault", model_test: "BCS 200 Model Test", custom: "Custom Quiz", challenge: "Challenge" };

const STORAGE = "bcs-lang";
const listeners = new Set<() => void>(); // components that show words
let memory: Lang | null = null; // used when the browser blocks storage

/** The chosen language. Bangla until the learner picks English. */
export function language(): Lang {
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

/** English needs "1 question", but the sentences are written for many: "{n} questions". */
export const singular = (text: string) => text.replace(/(?<![\d.,])1 ((?:more )?(?:question|mark|minute|second|day|point|card|flashcard|mistake|learner|feature))s\b/g, "1 $1");

const ordinals = new Intl.PluralRules("en", { type: "ordinal" });

/** Everything a component needs to show words, numbers and dates. */
export function useText() {
  const lang = useSyncExternalStore(subscribe, language, () => "bn" as Lang); // the server always renders Bangla
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const n = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 2 }); // Bangla digits in Bangla
  return {
    lang,
    n,
    t: (key: keyof Words, values?: Record<string, string | number>) => {
      const shown = Object.fromEntries(Object.entries(values ?? {}).map(([k, v]) => [k, typeof v === "number" ? n(v) : v]));
      const text = fill(dictionaries[lang][key], shown);
      return lang === "en" && values ? singular(text) : text;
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
