// Shapes of the API answers. They mirror the Go structs with the same names.

export type Role = "learner" | "editor" | "admin";
export type Mode = "full_mock" | "quick_run" | "daily_practice" | "vault_retry";
export type Letter = "A" | "B" | "C" | "D";
export const LETTERS: Letter[] = ["A", "B", "C", "D"];

export type User = { id: string; name: string; email: string; target_bcs: number; role: Role; status: "active" | "suspended"; created_at: string; last_login_at: string | null };

export type List<T> = { items: T[]; total: number; page: number; size: number };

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
export type ModeStatus = ExamConfig & { remaining_today: number | null; pro_only: boolean; running_attempt_id: string | null };

export type ExamQuestion = {
  position: number;
  id: number;
  subject: string;
  subject_bn: string;
  body: string;
  options: Record<Letter, string>;
  selected_option: Letter | null;
  is_marked: boolean;
  is_guess: boolean;
};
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
export type Change = { position: number; selected_option: Letter | null; is_marked: boolean; is_guess: boolean; client_seq: number };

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
  percentage: number;
  pass_percent: number;
  passed: boolean;
  started_at: string;
  submitted_at: string;
};
export type Tally = {
  subject_id: number;
  subject: string;
  subject_bn: string;
  topic?: string;
  syllabus_marks?: number;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracy: number;
  marks_at_stake?: number;
};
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
export type ReviewItem = {
  position: number;
  question_id: number;
  subject: string;
  subject_bn: string;
  topic: string;
  body: string;
  options: Record<Letter, string>;
  selected_option: Letter | null;
  correct_option: Letter;
  is_marked: boolean;
  is_guess: boolean;
  explanation: string;
  source: string;
};
export type Result = { summary: Summary; is_pro: boolean; subjects: Tally[]; topics: Tally[] | null; guess: GuessReport | null; review: ReviewItem[] };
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
};

export type VaultItem = {
  question_id: number;
  subject: string;
  subject_bn: string;
  topic: string;
  body: string;
  correct_streak: number;
  wrong_count: number;
  skipped_count: number;
  last_seen_at: string;
  mastered_at: string | null;
};
export type VaultPage = { active: number; mastered: number; mastery_target: number; list: List<VaultItem> };

export type Explanation = { summary: string; why_correct: string; why_wrong: string; example: string; memory_tip: string };
export type Strategy = {
  headline: string;
  weaknesses: { title: string; detail: string }[];
  strengths: string[];
  daily_plan: { day: number; focus: string; task: string }[];
  exam_tactic: string;
};
export type AiAnswer<T> = { origin: "gemini" | "coach"; content: T };

export type Plan = { code: string; name: string; price_bdt: number; duration_days: number; is_highlighted: boolean; is_active: boolean; sort_order: number };
export type Quote = { list_price_bdt: number; discount_bdt: number; amount_bdt: number };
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
export type SubscriptionStatus = { is_pro: boolean; pro_until: string | null; subscriptions: Subscription[]; payments: Payment[] };

export type Topic = { id: number; subject_id: number; name: string; questions: number };
export type Subject = { id: number; name: string; name_bn: string; syllabus_marks: number; sort_order: number; questions: number; topics: Topic[] };

// ---- admin pages ----
export type AdminUser = User & { pro_until: string | null; attempts: number };
export type AdminAttempt = Summary & { user_name: string; user_email: string };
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
  updated_at: string;
};
export type ImportResult = { added: number; skipped: number; errors: { line: number; message: string }[] | null };
export type Report = { id: number; question_id: number; body: string; reason: "wrong_answer" | "typo" | "outdated" | "unclear"; note: string; status: string; created_at: string };
export type Coupon = { code: string; partner_name: string; percent_off: number; commission_percent: number; max_redemptions: number | null; redeemed_count: number; expires_at: string | null; is_active: boolean };
export type AdminSubscription = Subscription & { user_name: string; user_email: string; amount_bdt: number | null; revoked_at: string | null };
export type Setting = { key: string; value: number; description: string };
export type AuditRow = { id: number; actor: string; action: string; entity: string; entity_id: string; created_at: string };
export type Dashboard = {
  totals: { users: number; active_pro: number; revenue_bdt: number; exams_finished: number; exams_today: number; average_percent: number; questions: number; open_reports: number };
  days: { date: string; sign_ups: number; exams: number; revenue_bdt: number }[] | null;
  partners: { code: string; partner_name: string; sales: number; revenue_bdt: number; commission_bdt: number }[] | null;
  funnel: { name: string; users: number }[] | null;
};
