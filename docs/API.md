# API reference

Base path: `/api/v1`. Requests and answers are JSON. The only exception is the CSV import.

## Basics

**Login.** A new password or a suspended account ends all other logins at once. `POST /auth/login` sets two HttpOnly cookies: an access token (15 minutes) and a refresh token (14 days, sent only to `/auth`). The browser adds them by itself. When a request returns 401, the web app calls `POST /auth/refresh` once and repeats the request.

**Requests from other websites** are refused with 403 when the `Origin` header is not listed in `APP_ORIGIN`.

**Unknown fields** in a request body are refused with 400. This catches typing mistakes and attempts to set fields such as `role`.

**Lists** take `?page=1&size=20` (at most 100) and return `{"items": [], "total": 0, "page": 1, "size": 20}`.

**Errors** always have the same form:

```json
{
  "error": {
    "code": "VALIDATION",
    "message": "Please check the highlighted fields.",
    "fields": { "coupon_code": "We do not know this code." },
    "request_id": "9dc94b1d-8372-47c2-9aa8-06bb1a6b4495"
  }
}
```

| Status | Code | Meaning |
|---|---|---|
| 400 | `BAD_REQUEST` | The body cannot be read, or has an unknown field |
| 401 | `UNAUTHORIZED` | Not logged in, or the session has ended |
| 402 | `PRO_REQUIRED`, `PLAN_LIMIT` | Part of Pro, or the Free limit of today is used up |
| 403 | `FORBIDDEN` | Wrong role, suspended account or unknown website |
| 404 | `NOT_FOUND` | Does not exist, or belongs to somebody else |
| 409 | `EMAIL_TAKEN`, `EXAM_OVER`, `VAULT_EMPTY`, `BANK_EMPTY`, `BANK_CHANGED`, `MODE_CLOSED`, `NOT_ENOUGH_DATA`, `ALREADY_CORRECT`, `COUPON_UNAVAILABLE`, `DUPLICATE`, `IN_USE`, `SELF_LOCKOUT` | The request is fine but does not fit the current state |
| 413 | `BAD_REQUEST` | More than 1 MB (5 MB for the import) |
| 422 | `VALIDATION` | See `fields` |
| 429 | `RATE_LIMITED`, `DAILY_LIMIT` | Too many requests, or the daily limit of a Pro learner |
| 500 | `INTERNAL` | Our fault. Search the log for `request_id` |

**Rate limits:** 10 wrong passwords per account and 100 logins per address in 15 minutes, 10 registrations per address in an hour, 240 other requests per user in a minute.

## Account

| Method | Path | Body | Answer |
|---|---|---|---|
| POST | `/auth/register` | `{name, email, password, target_bcs}` | 201, the user |
| POST | `/auth/login` | `{email, password}` | the user |
| POST | `/auth/refresh` | | new cookies |
| POST | `/auth/logout` | | clears the cookies |
| GET | `/me` | | the user |
| PATCH | `/me` | `{name, target_bcs}` | the user |
| PUT | `/me/goal` | `{exam_date, daily_minutes, target_score}` | the user. `exam_date` is `YYYY-MM-DD` or empty, minutes 15 to 600, score 40 to 200 |
| POST | `/me/password` | `{current_password, new_password}` | ends all other sessions |

## Plans and checkout

| Method | Path | Body | Answer |
|---|---|---|---|
| GET | `/plans` (public) | | plans on sale |
| GET | `/subscription` | | `{is_pro, pro_until, subscriptions, payments}` |
| POST | `/checkout/preview` | `{plan_code, coupon_code}` | `{list_price_bdt, discount_bdt, amount_bdt}` |
| POST | `/checkout` | `{plan_code, method, coupon_code, idempotency_key}` | 201, a `pending` payment |
| GET | `/checkout/{id}` | | the payment |
| POST | `/checkout/{id}/complete` | `{outcome}`: `succeeded`, `failed` or `cancelled` | the payment |

`method` is `bkash`, `nagad` or `card`. Sending the same `idempotency_key` again returns the first payment. Completing a payment twice creates one subscription. The subscription stores its start and expiry date:

```json
{ "plan_name": "Pro Month", "starts_at": "2026-12-26T18:25:17Z", "ends_at": "2027-01-25T18:25:17Z" }
```

## Exams

| Method | Path | Body | Answer |
|---|---|---|---|
| GET | `/exam-rules` (public) | | length, time, marks and daily limits of every kind of exam, for the first page and the plans page |
| GET | `/demo/questions` (public) | | ten supplied questions, one from each subject, new ones with each request |
| POST | `/demo/check` (public) | `{answers: [{id, selected_option}]}` | marks 1 to 10 of them with explanations. Nothing is stored |
| GET | `/subjects` | | subjects with topics and question counts |
| GET | `/exams` | | every mode with rules, `remaining_today`, `pro_only`, `running_attempt_id` |
| GET | `/question-bank` | | past questions in two orders: `papers` (`bcs_no`, newest first) and `subjects` with their `topics`, each with `questions` and `right` (answered right once) |
| POST | `/attempts` | `{mode, subject_id?, topic_id?, set?, bcs_no?, all?, subject_ids?, count?, seconds_each?, from?}` | 201 `{id}`, or 200 with the exam that runs already |
| GET | `/attempts/{id}` | | questions, saved answers and `remaining_ms` |
| PATCH | `/attempts/{id}/answers` | `{changes}` | `{remaining_ms}` |
| POST | `/attempts/{id}/submit` | `{changes}` | marks the exam. Safe to repeat |
| GET | `/attempts?mode=&passed=&page=&size=` | | finished exams, the newest first. `passed` is `true` or `false` |
| GET | `/attempts/{id}/result` | | score, subjects, topics (Pro), Guess Coach (Pro), all answers and any question-specific `sources` on each review item |

`mode` is `full_mock`, `quick_run`, `model_test`, `daily_practice`, `past_bcs`, `vault_retry` or `custom`. `subject_id` and `topic_id` work with daily practice, past exams and the vault. `bcs_no` works with `past_bcs` and chooses one exam; with `all: true` the set holds every question of that exam. A past BCS set for a topic has only questions of this topic. A practice for a topic with few questions is filled up with its subject. `set` works with `vault_retry`, see below.

For a custom quiz, send `{"mode":"custom","subject_ids":[1,2],"count":10,"seconds_each":36,"from":"past"}` to `POST /attempts`. Omit `subject_ids` to include all subjects. Omit `from` for the full bank or use `"new"` to exclude questions seen in the past 90 days. A custom quiz accepts 5–100 questions and 10–180 seconds per question. The Free cap is the admin's configured custom question count. A shorter selection reduces the time proportionally, with a minimum of one minute.

For `past_bcs` and `vault_retry`, choose a `count` of 1–200 or omit it for the configured length. Omit `count` for a whole paper with `all: true`. Vault retries also accept a pace and subject list. Use `set: "saved"` for bookmarked questions. To join a challenge use `POST /challenges/{code}/start` instead of creating a normal attempt.

While an exam runs, the API sends **no** correct answers and no explanations.

A change describes the whole state of one question. `client_seq` grows with each change on the phone. The server keeps the newest one, so late or repeated requests do no harm:

```json
{
  "changes": [
    { "position": 7, "selected_option": "B", "is_marked": true, "is_guess": false, "client_seq": 21 }
  ]
}
```

`selected_option: null` clears an answer. Marks are whole numbers in hundredths (`marks_wrong_x100: 50` is −0.5). `accuracy` is a share from 0 to 1, and `percentage` goes from 0 to 100.

## Progress and vault

| Method | Path | Answer |
|---|---|---|
| GET | `/analytics/overview` | average, best, streak, last exams, `totals` and `days` (twelve weeks of exams, untimed reading, flashcards and quiz games by Dhaka date). Vault retries do not count for average and best. Pro: `trend` for the chart (also without them), `projection` for the 200-mark exam with a range, subjects with `marks_at_stake` and `before` (accuracy in earlier exams), topics, `habits`, Guess Coach. `marks_at_stake` is what is missing to full marks, so with the projection it adds up to the marks of all practised subjects |
| GET | `/streak` | `{current, longest, total, today, week, next, badges}`. `week` has seven days from Saturday to Friday. A finished exam, ten distinct questions read, ten flashcards or a quick game make a day count |
| GET | `/leaderboard?period=&target_bcs=` | `{period, from, to, learners, rows, me, gap}`. `period` is `week`, `last` or `month`; `target_bcs` shows only learners of one batch. `rows` holds up to 50 learners with a short name, `me` is always the own row or `null`, `gap` the points to the next place |
| PUT | `/me/board` | send `{show}` to join or leave the leaderboard |
| GET | `/vault/shelves` | the vault per subject and topic, and the size of each set |
| GET | `/vault?status=active&subject_id=&topic_id=&set=` | questions with answer, sources and `correct_streak`. `status` may be `mastered` |
| PUT, DELETE | `/vault/saved/{question_id}` | saves a question for later, or removes the mark |
| POST | `/questions/{id}/report` | send `{reason, note}`. `reason` is `wrong_answer`, `typo`, `outdated` or `unclear` |

Sets of the vault: `stubborn` (missed three times or more), `almost` (one right answer missing), `skipped` (never answered), `old` (not seen for a week), `saved` (marked for review in an exam).

**Points of the leaderboard.** For each question only the latest answer in the period counts, with the marks of its exam: +1 or −0.5. Empty answers count nothing. The list is calculated once a minute and shared by everybody.

## Quick practice

| Method | Path | Answer |
|---|---|---|
| GET | `/quick-rules` (public) | `{cards_free_daily, rounds_free_daily}` |
| GET | `/cards?from=&subject_id=&topic_id=&bcs_no=` | up to 20 cards with their answers. `from` is empty, `mistakes` or `past`. Due cards come first, then mistakes and new questions |
| POST | `/cards/{question_id}` | send `{known}`. Answers `{box, days, left_today}`; `days` is the time until the card comes back |
| GET | `/cards/summary` | `{boxes, due, reviewed_today, cards_left, rounds_left}` |
| POST | `/quick/rounds` | 40 mixed questions with their answers for one quick game |
| GET | `/study?bcs_no=&subject_id=&topic_id=&page=&size=` | past BCS questions with answers for reading, always in the same order. `saved` tells whether the learner has saved the question. No daily limit |
| GET | `/study?q=&subject_id=&topic_id=&bcs_no=&page=&size=` | search in the whole question bank, the best hit first. Small spelling mistakes are fine, see below |
| PUT | `/study/{id}/read` | No body. Returns 204. Counts the question once per learner per Dhaka day when the answer is revealed. Reading does not affect marks or rank |

`null` for a rest means "no limit". Questions of an exam that is running at the moment are left out, because a card shows the answer. Quick practice never changes results or averages.

**Search.** Letters that sound the same count as one (ি and ী, ন and ণ, শ, ষ and স), and Bangla digits equal English ones. A word matches when it is the same or the beginning of a longer one. Only when nothing matches, words with one other letter are tried (two for 8 letters or more). A question must have every word of the search; when none has, those with the most words are shown. A word in the question counts more than one in the topic, an option or the explanation. Questions of a running exam are left out.

## Challenges

Everyone gets the same set. The time scales with the number of questions, with a minimum of one minute.

| | Address | Body | Answer |
|---|---|---|---|
| POST | `/challenges` | `{subject_id?, topic_ids?, count?}` | 201 `{code}`. Choose 1–100 available questions or omit the count for the configured default. Topics must belong to the selected subject. The code is the secret part of the link `/c/CODE` |
| GET | `/challenges` | | the 20 newest challenges that the learner made or played |
| GET | `/challenges/{code}/invite` | | who invites, number of questions, seconds, players, `open`. **No login needed** |
| GET | `/challenges/{code}` | | the same with `rows`: rank, short name, points, right answers and seconds |
| POST | `/challenges/{code}/start` | | 201 `{id}` of the new exam, or 200 with the exam that the learner has already |

- Everybody has one try. The exam itself uses the normal addresses under `/attempts`.
- `points`, `correct` and `seconds` of all players are `null` until the learner's own exam is over.
- More points win, then less time. Equal points and equal time share a rank.
- Nobody can start after a week: `CHALLENGE_CLOSED` (409). While another challenge is running: `EXAM_RUNNING` (409). A learner can make 20 challenges a day: `DAILY_LIMIT` (429).

## AI (Pro)

| Method | Path | Body |
|---|---|---|
| POST | `/ai/explain` | `{attempt_id, position, language}`. The answer has `sources`: pages from our question bank, not links from the AI |
| POST | `/ai/study-strategy` | `{language}` |
| POST | `/ai/ask` | `{question, language}`, 3 to 300 characters. The answer is `{answer, mode, subject_id}`, where `mode` names an exercise that fits. Nothing of it is stored |

`language` is `en` or `bn`. `origin` tells who wrote the answer: `gemini` or `coach` (the built-in fallback).

```json
{
  "origin": "coach",
  "content": { "summary": "", "why_correct": "", "why_wrong": "", "example": "", "memory_tip": "" }
}
```

A strategy contains `headline`, `note` (a short letter), `goal` (`now`, `target`, `days_left`, `per_week`), `findings` (habits with a number, a level and advice), `weaknesses` with their topics, `strengths`, `daily_plan` (seven days with `steps` of `minutes`, `text` and the exercise to start) and `exam_tactic`.

## Admin

All paths start with `/admin`. Editors can use the first table, admins everything. The role is read from the database on each request, so a removed admin loses access at once. Every change is written to the change log.

| Method | Path | Notes |
|---|---|---|
| GET, POST | `/questions` | filters `q`, `subject_id`, `topic_id`, `source` |
| GET, PUT, DELETE | `/questions/{id}` | old results keep a deleted question |
| POST | `/questions/import` | CSV as the body. Answers `{added, skipped, errors: [{line, message}]}` |
| POST | `/subjects`, `/topics` | read them with `GET /subjects` |
| PUT, DELETE | `/subjects/{id}`, `/topics/{id}` | deleting works only when they are empty |
| GET | `/reports?status=open` | `open`, `resolved` or `rejected` |
| PATCH | `/reports/{id}` | `{status}` |

| Method | Path | Notes |
|---|---|---|
| GET | `/dashboard` | totals, last 14 days, funnel, partner sales |
| GET | `/users?q=` | name, email, plan, exams |
| PATCH | `/users/{id}` | `{role, status}`. Nobody can lock themselves out |
| POST | `/users/{id}/grant` | `{days}`. 0 ends Pro now |
| GET | `/attempts?q=`, `/attempts/{id}` | all results |
| GET | `/subscriptions` | with dates and amount |
| GET | `/exam-configs` | |
| PUT | `/exam-configs/{mode}` | count, time, marks, pass mark, Free and Pro limits. `null` = no limit, `0` = Pro only |
| GET, PUT | `/settings`, `/settings/{key}` | `vault_mastery_target`, `ai_daily_limit` |
| GET, PUT | `/plans`, `/plans/{code}` | price, days, on sale |
| GET, PUT | `/coupons`, `/coupons/{code}` | partner codes |
| GET | `/audit` | the change log |

## Operations

These are outside `/api/v1`.

| Path | Purpose |
|---|---|
| `/healthz` | GET and HEAD check the API process without waking the database. Use this for uptime monitoring. |
| `/readyz` | GET and HEAD also check database connectivity. GET includes the running commit. |
| `/metrics` | Prometheus numbers. Needs `Authorization: Bearer METRICS_TOKEN` in production |
