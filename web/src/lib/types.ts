// Shapes of the API answers. They mirror the Go structs with the same names.

export type Role = "learner" | "editor" | "admin";
export type Mode = "full_mock" | "quick_run" | "daily_practice" | "past_bcs" | "vault_retry" | "model_test" | "custom" | "challenge";
export type Letter = "A" | "B" | "C" | "D";
export const LETTERS: Letter[] = ["A", "B", "C", "D"];

/** The account of the person who is logged in. The goal is for the coach. */
export type User = { id: string; name: string; email: string; target_bcs: number; exam_date: string | null; daily_minutes: number; target_score: number; on_board: boolean; role: Role; status: "active" | "suspended"; created_at: string; last_login_at: string | null };

/** One page of a longer list. */
export type List<T> = { items: T[]; total: number; page: number; size: number };

/** The rules of one kind of exam. An admin can change them. */
export type ExamConfig = {
  mode: Mode;
  title: string;
  question_count: number;
  duration_seconds: number;
  marks_correct_x100: number; // marks times 100, so 50 means half a mark
  marks_wrong_x100: number;
  pass_percent: number;
  free_daily_limit: number | null; // null = unlimited, 0 = Pro only
  pro_daily_limit: number | null;
};
/** The rules plus what this learner may do today. */
export type ModeStatus = ExamConfig & { remaining_today: number | null; pro_only: boolean; running_attempt_id: string | null };

/** A question during the exam. The right answer is missing on purpose. */
export type ExamQuestion = {
  position: number;
  id: number;
  subject: string;
  subject_bn: string;
  bcs_no: number; // the BCS that asked this fact, 0 = none
  body: string;
  options: Record<Letter, string>;
  selected_option: Letter | null;
  is_marked: boolean;
  is_guess: boolean;
};
/** A running exam with all its questions. */
export type ExamView = {
  id: string;
  mode: Mode;
  title: string;
  status: "in_progress" | "submitted" | "auto_submitted";
  remaining_ms: number;
  marks_correct_x100: number;
  marks_wrong_x100: number;
  last_seq: number;
  questions: ExamQuestion[];
};
/** One changed answer on its way to the server. The highest client_seq wins. */
export type Change = { position: number; selected_option: Letter | null; is_marked: boolean; is_guess: boolean; client_seq: number };

/** A question that visitors may answer without an account. */
export type DemoQuestion = Pick<ExamQuestion, "id" | "subject" | "subject_bn" | "body" | "options">;
/** The marked answers of a visitor. `items` has the order of the answers. */
export type DemoResult = { score: number; full_marks: number; percentage: number; passed: boolean; correct: number; wrong: number; skipped: number; items: { id: number; correct_option: Letter; explanation: string; simple_example: string }[] };

/** The headline of a finished exam. */
export type Summary = {
  id: string;
  mode: Mode;
  status: string;
  question_count: number;
  correct: number;
  wrong: number;
  skipped: number;
  score: number;
  full_marks: number;
  marks_right: number; // for one right answer
  marks_wrong: number; // lost by one wrong answer
  percentage: number;
  pass_percent: number;
  passed: boolean;
  started_at: string;
  submitted_at: string;
};
/** Results of one subject or one topic. `accuracy` is a share from 0 to 1. */
export type Tally = {
  subject_id: number;
  subject: string;
  subject_bn: string;
  topic_id?: number;
  topic?: string;
  topic_bn?: string;
  syllabus_marks?: number;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracy: number;
  marks_at_stake?: number;
  before: number | null; // accuracy in earlier exams
};
/** What guessing earned or cost, for the Guess Coach. */
export type GuessReport = {
  guesses: number;
  guess_correct: number;
  guess_accuracy: number;
  sure_answers: number;
  sure_correct: number;
  sure_accuracy: number;
  net_marks: number;
  break_even: number;
  advice: "keep" | "narrow" | "skip" | "none";
  score_if_skipped: number;
};
/** A question after the exam, now with the right answer and its explanation. */
export type ReviewItem = {
  position: number;
  question_id: number;
  subject: string;
  subject_bn: string;
  subject_id: number;
  topic: string;
  topic_bn: string;
  topic_id: number;
  bcs_no: number;
  body: string;
  options: Record<Letter, string>;
  selected_option: Letter | null;
  correct_option: Letter;
  is_marked: boolean;
  is_guess: boolean;
  explanation: string;
  source: string;
  sources?: Source[];
};
/** The full result page. `topics` and `guess` are null on the Free plan. */
export type Result = { summary: Summary; is_pro: boolean; subjects: Tally[]; topics: Tally[] | null; guess: GuessReport | null; review: ReviewItem[] };
/** The numbers of the progress page. The Pro parts are null on the Free plan. */
export type Overview = {
  is_pro: boolean;
  exams: number;
  average_percent: number;
  best_percent: number;
  streak_days: number;
  recent: Summary[];
  trend: Summary[] | null; // for the chart, without vault retries
  subjects: Tally[] | null;
  topics: Tally[] | null;
  guess: GuessReport | null;
  totals: { questions: number; minutes: number; lost_marks: number; pace_seconds: number; wrong_answers: number };
  days: { date: string; reads: number; cards: number; rounds: number; exams: number; questions: number; minutes: number }[] | null;
  habits: Habits | null; // how the learner works
  projection: { score: number; low: number; high: number; subjects: number; marks: number } | null; // for the real exam
};

/** Numbers about the way a learner works. */
export type Habits = { pace_seconds: number; time_outs: number; skip_share: number; minus_per_100: number; repeated_misses: number; active_days: number };

/** A page that confirms the answer of a question. */
export type Source = { title: string; publisher: string; url: string };

/** How many questions of a subject or a topic wait in the vault, and why. */
export type VaultCount = { active: number; wrong: number; skipped: number; almost: number; mastered: number; saved: number };
export type TopicShelf = VaultCount & { id: number; subject_id: number; name: string; name_bn: string; last_seen_at: string | null };
export type SubjectShelf = VaultCount & { id: number; name: string; name_bn: string; syllabus_marks: number; topics: TopicShelf[] };
/** Small groups of questions that belong together. */
export const VAULT_SETS = ["stubborn", "almost", "skipped", "old", "saved"] as const;
export type VaultSet = (typeof VAULT_SETS)[number];
/** The vault sorted by subject and topic. */
export type Shelves = VaultCount & { mastery_target: number; sets: Partial<Record<VaultSet, number>>; subjects: SubjectShelf[] };

/** A question in the Mistake Vault with its progress. */
export type VaultItem = {
  question_id: number;
  subject: string;
  subject_bn: string;
  topic: string;
  topic_bn: string;
  bcs_no: number;
  body: string;
  answer: string;
  explanation: string;
  sources: Source[];
  mastered: boolean;
  saved: boolean;
  correct_streak: number;
  wrong_count: number;
  skipped_count: number;
  last_seen_at: string;
};
export type VaultPage = { active: number; mastered: number; mastery_target: number; list: List<VaultItem> };

/** The five parts of "Explain simply". */
export type Explanation = { summary: string; why_correct: string; why_wrong: string; example: string; memory_tip: string };
/** One part of a study day. Mode is the exam to start, or empty. */
export type Step = { kind: "read" | "cards" | "practice" | "vault" | "past" | "run" | "mock" | "review"; minutes: number; text: string; mode: Mode | ""; subject_id: number; topic_id: number };
/** One habit that wins or loses marks. */
export type Finding = { key: string; title: string; value: string; level: "good" | "watch" | "bad"; detail: string; action: string };
/** A weak subject: its numbers, its topics and how to study it. */
export type Weakness = { title: string; detail: string; method: string; subject_id: number; accuracy: number; marks: number; marks_at_stake: number; gain: number; topics: { topic_id: number; name: string; right: number; total: number }[] };
/** The study plan for seven days. */
export type Strategy = {
  headline: string;
  note: string;
  goal: { now: number; target: number; days_left: number; per_week: number; text: string };
  findings: Finding[];
  weaknesses: Weakness[];
  strengths: string[];
  daily_plan: { day: number; focus: string; topic?: string; task: string; steps: Step[] }[];
  exam_tactic: string;
};
/** The answer to a typed question, with an exercise that fits. */
export type CoachReply = { answer: string; mode: Mode | "cards" | ""; subject_id: number };
/** An answer of the AI Coach, and who wrote it. */
export type AiAnswer<T> = { origin: "gemini" | "coach"; content: T; sources?: Source[] };

/** A question with its answer, for flashcards and quick games. */
export type Card = {
  question_id: number;
  subject: string;
  subject_bn: string;
  subject_id: number;
  topic: string;
  topic_bn: string;
  bcs_no: number;
  body: string;
  options: Record<Letter, string>;
  correct_option: Letter;
  explanation: string;
  simple_example: string;
  sources: Source[] | null;
  box: number; // 0 = new
  saved: boolean; // only filled in for reading
};
/** null means unlimited. */
export type Deck = { cards: Card[]; left_today: number | null };
/** Cards in box 1 to 5, and what is left of the Free plan today. */
export type CardSummary = { boxes: number[]; due: number; reviewed_today: number; cards_left: number | null; rounds_left: number | null };
/** Daily limits of the Free plan. */
export type QuickRules = { cards_free_daily: number; rounds_free_daily: number };
/** One past exam: how many of its facts we have, and how many the learner has answered correctly. */
export type PastPaper = { bcs_no: number; questions: number; right: number };
export type PastTopic = { id: number; subject_id: number; name: string; name_bn: string; questions: number; right: number };
export type PastSubject = { id: number; name: string; name_bn: string; syllabus_marks: number; questions: number; right: number; topics: PastTopic[] };
/** Past questions, sorted by exam and by topic. */
export type PastBank = { papers: PastPaper[]; subjects: PastSubject[] };

/** What everybody with the link may know about a challenge. */
export type Invitation = { topics?: string; topics_bn?: string; code: string; by: string; subject: string; subject_bn: string; questions: number; seconds: number; players: number; closes_at: string; open: boolean };
/** One player. The numbers are null until the learner's own exam is over. */
export type ChallengeRow = { rank: number; name: string; is_me: boolean; finished: boolean; points: number | null; correct: number | null; seconds: number | null };
/** A challenge with the learner's own part in it. Without an attempt the learner has not started. */
export type Challenge = Invitation & { is_mine: boolean; finished: boolean; attempt_id: string | null };
export type ChallengeBoard = Invitation & { is_mine: boolean; finished: boolean; attempt_id: string | null; rows: ChallengeRow[] };

/** Studying day after day. */
export type WeekDay = { date: string; done: boolean };
export type Streak = { current: number; longest: number; total: number; today: boolean; week: WeekDay[]; next: number; badges: number[] };

/** The leaderboard. Names are short, and nobody gets an ID or an email address. */
export type BoardRow = { rank: number; name: string; target_bcs: number; points: number; right: number; answered: number; is_me: boolean };
export type Period = "week" | "last" | "month";
export type Board = { period: Period; from: string; to: string; learners: number; rows: BoardRow[]; me: BoardRow | null; gap: number };

export type Plan = { code: string; name: string; price_bdt: number; duration_days: number; is_highlighted: boolean; is_active: boolean; sort_order: number };
/** The price before and after a partner code, in taka. */
export type Quote = { list_price_bdt: number; discount_bdt: number; amount_bdt: number };
/** One order. The price stays as it was at the checkout. */
export type Payment = Quote & {
  id: string;
  plan_code: string;
  plan_name: string;
  coupon_code: string | null;
  duration_days: number;
  method: "bkash" | "nagad" | "card";
  status: "pending" | "succeeded" | "failed" | "cancelled";
  created_at: string;
  completed_at: string | null;
};
export type Subscription = { id: string; plan_code: string; plan_name: string; starts_at: string; ends_at: string };
/** Everything the account page shows about Pro. */
export type SubscriptionStatus = { is_pro: boolean; pro_until: string | null; subscriptions: Subscription[]; payments: Payment[] };

export type Topic = { id: number; subject_id: number; name: string; name_bn: string; questions: number };
export type Subject = { id: number; name: string; name_bn: string; syllabus_marks: number; sort_order: number; questions: number; topics: Topic[] };

// ---- admin pages ----
export type AdminUser = User & { pro_until: string | null; attempts: number };
export type AdminAttempt = Summary & { user_name: string; user_email: string };
/** A question with its answer, for staff only. */
export type AdminQuestion = {
  id: number;
  subject_id: number;
  subject: string;
  topic_id: number;
  topic: string;
  body: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: Letter;
  explanation: string;
  simple_example: string;
  language: string;
  source: string;
  bcs_no: number;
  updated_at: string;
  sources: Source[];
};
/** What happened with the rows of a CSV file. */
export type ImportResult = { added: number; skipped: number; errors: { line: number; message: string }[] | null };
export type Report = { id: number; question_id: number; body: string; reason: "wrong_answer" | "typo" | "outdated" | "unclear"; note: string; status: string; created_at: string };
/** A partner code with its discount and the partner's share. */
export type Coupon = { code: string; partner_name: string; percent_off: number; commission_percent: number; max_redemptions: number | null; redeemed_count: number; expires_at: string | null; is_active: boolean };
export type AdminSubscription = Subscription & { user_name: string; user_email: string; amount_bdt: number | null; revoked_at: string | null };
export type Setting = { key: string; value: number; description: string };
export type AuditRow = { id: number; actor: string; action: string; entity: string; entity_id: string; created_at: string };
/** All numbers of the first admin page. */
export type Dashboard = {
  totals: { users: number; active_pro: number; revenue_bdt: number; exams_finished: number; exams_today: number; average_percent: number; questions: number; open_reports: number };
  days: { date: string; sign_ups: number; exams: number; revenue_bdt: number }[] | null;
  partners: { code: string; partner_name: string; sales: number; revenue_bdt: number; commission_bdt: number }[] | null;
  funnel: { name: string; users: number }[] | null;
};
