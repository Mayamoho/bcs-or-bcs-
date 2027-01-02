# BCS or BCS

[![CI](https://github.com/Mayamoho/bcs-or-bcs-/actions/workflows/ci.yml/badge.svg)](https://github.com/Mayamoho/bcs-or-bcs-/actions/workflows/ci.yml)

A mobile-first exam platform for the BCS Preliminary. Learners take a 30-minute **Quick Commute Run** with one thumb, sit a **100-question mock** with real negative marking, practise what **19 past BCS exams** asked, and meet their mistakes again in the **Mistake Vault** until they master them. They search every question, build their own quizzes and **challenge a friend** with a link. A **streak** and a weekly **leaderboard** keep them going. An **AI Coach** explains missed questions with everyday examples and plans the next seven days, in Bangla or English.

![The first page, home and the question bank by exam in light mode, the leaderboard and a challenge between two friends in dark mode, on a phone](docs/screenshots/phone.png)

| | |
|---|---|
| **Live app** | <https://bcs-or-bcs.vercel.app> |
| **Live walkthrough** | <https://bcs-or-bcs.vercel.app/walkthrough>: a two-minute video as a visitor, Free user, Pro user and admin |
| **Study before practising** | [52 Bangla lessons and 10 PDFs](https://bcs-or-bcs.vercel.app/study) available without signing in, even during API startup |
| **All features** | <https://bcs-or-bcs.vercel.app/features>: what each feature does and who can use it |
| **Try it without an account** | sample questions on the first page and a [demo exam](https://bcs-or-bcs.vercel.app/try) with 10 questions |
| **Live API** | <https://bcs-or-bcs-api.onrender.com/api/v1/plans> (health check: [`/readyz`](https://bcs-or-bcs-api.onrender.com/readyz)) |
| **FAQ** | <https://bcs-or-bcs.vercel.app/faq> |
| **Documents** | [System architecture](docs/ARCHITECTURE.md) · [SRS](docs/srs/srs.pdf) · [SDD](docs/sdd/sdd.pdf) · [API reference](docs/API.md) · [Deployment](docs/DEPLOYMENT.md) · [Code tour](docs/CODE_TOUR.md) · [Brief verification](docs/BRIEF.md) |

> The free API server sleeps after 15 quiet minutes. The first page that needs data can then take about a minute; after that it is fast.

## Test logins

| Role | Email | What it shows |
|---|---|---|
| Free ("Abu" in the app) | `free@bcs.test` | Daily limits and locked Pro features |
| Pro ("Kawser" in the app) | `pro@bcs.test` | Everything, with a history of exams |
| Admin | `admin@bcs.test` | The admin app at `/admin` |

On your own computer the password is `Demo12345`. The live site uses another password, set with `SEED_DEMO_PASSWORD` and sent with the submission, because anyone can read this page and an admin can change real data.

These accounts are shared, so nobody can lock the others out: their passwords and access cannot be changed in the app, and each start of the API repairs them. A new `SEED_DEMO_PASSWORD` works from the next start. For a longer test it is better to create your own account, because an account can have only one running exam of each kind.

## Run it

### With Docker (everything, with two copies of the API behind a load balancer)

```bash
docker compose up --build
```

Open <http://localhost:8080>. The database is filled automatically.

### Without Docker

You need [Go 1.27](https://go.dev/dl/) and [Node.js 24 or newer](https://nodejs.org). PostgreSQL is not needed: `devdb` downloads and runs one inside the project folder.

```bash
# Terminal 1: database on port 5433
cd api
cp .env.example .env
go run ./cmd/devdb

# Terminal 2: import the questions, then start the API on port 8000
cd api
go run ./cmd/seed
go run ./cmd/server

# Terminal 3: web app on port 3000
cd web
cp .env.example .env.local
npm install
npm run dev
```

Open <http://localhost:3000>. In Windows PowerShell the same commands work.

### The seed command

`go run ./cmd/seed` creates the tables, imports the supplied [`MARKORA_BCS_50_MCQ_Dataset.csv`](api/seed/MARKORA_BCS_50_MCQ_Dataset.csv), adds our 845 questions on past BCS facts, and creates the three test accounts. It can be repeated: questions that exist already are skipped. Admins can import more questions in the same CSV format on the Questions page.

**How a 100-question mock works with a 50-question dataset.** The seed adds 845 questions on facts that the 27th to 50th BCS preliminary asked, each with the number of its exam. An exam spreads its questions over the ten subjects by their marks in the official syllabus, and every subject has enough of them for the 200-mark model test. If an admin deletes questions until too few are left, the exam uses what exists and shortens the time in proportion. A question never appears twice in one exam.

## Features

| From the brief | How it works here |
|---|---|
| Accounts | argon2id passwords, 15-minute access token, refresh token that changes on every use, HttpOnly cookies |
| Free and Pro | Server-side limits, simulated checkout, start and expiry date for each subscription |
| Question bank | Bangla and English, CSV import, 10 subjects with topics, search |
| Full Mock Exam | 100 questions, 60 minutes, all values can be changed by an admin |
| Quick Commute Run | 50 questions, 30 minutes, answers and buttons near the thumb |
| Marking | +1, −0.5, 0, calculated with whole numbers |
| Exam screen | Previous, Next, question palette, Mark for Review, confirmation before submitting |
| Timer | Lives on the server. A refresh, a locked phone or a wrong phone clock cannot change it |
| Results | Score, percentage, pass or fail, where the marks went, subjects with their topics and earlier averages, every answer explained |
| Mistake Vault | Wrong and skipped questions, sorted by subject and topic. Each topic can be retried on its own until every question was right twice in a row |
| AI | "Explain simply" on missed questions with checked sources to read more, analysis of weak subjects and habits, a personal seven-day plan for the exam date and the minutes the learner has, and answers to typed questions |
| Admin | Questions, subjects, topics, users, subscriptions, results, exam rules, limits, plans |

**Features we added**

Question bank and practice

- **Past BCS question bank.** 845 questions on facts asked in the 27th to the 50th BCS (2005 to 2026), sorted by exam and by topic. Learners can choose a timed set of 1 to 200 available questions or take a whole paper, or read the questions with answers, explanations and references. Reading has no daily limit. The wording, options and explanations are ours, see [licence and sources](#licence-and-sources).
- **BCS 200 Model Test.** 200 questions in two hours with the mark distribution of the official syllabus.
- **Custom quiz.** The learner selects the questions (all, past BCS, new, own mistakes, saved), the subjects, 5 to 100 questions (up to 20 on Free by default) and the time for each question.
- **Challenge a friend.** The host picks 1 to 100 available questions and can narrow the pool by subject and topic. Everyone answers the same questions at a time that suits them. The link works in every chat app. The scores stay hidden until your own exam is finished.
- **Question search.** One word, name or year searches the whole bank, also with spelling mistakes. `রবিন্দ্রনাথ` finds `রবীন্দ্রনাথ`, `Shakespere` finds `Shakespeare`, and `1971` finds `১৯৭১`. Questions can be saved for later.
- **OMR sheet.** The question list of an exam can be switched to a sheet with circles, like the form in the exam hall. Both views change the same answers.
- **Flashcards and quiz games.** Cards come back after 1, 2, 4, 8 and 16 days, and a missed card starts again. The 60-second quiz and the matching game work with a thumb or the keyboard.

Results and planning

- **Expected score.** The app estimates the score in the real 200-mark exam from the last 20 exams and shows the likely range. The scale uses the stations of Dhaka's metro line 6, ten marks from one to the next, up to the learner's target.
- **200 marks by subject.** One square for each mark of the real exam: green for a mark you get, red stripes for one you lose. The subject that costs the most comes first.
- **Target planner.** The learner sets the target marks and sees how many of ten questions each subject needs, for example "English: now 6 of 10, needed 8 of 10, +9 marks".
- **Topic groups.** Topics are grouped into study first, practise more, well prepared, and not enough data. A study calendar and today's tasks complete the page.
- **All results** in one place, with filters for the exam type and pass or fail.
- **Guess Coach.** The learner taps "I'm guessing" while answering. The app then shows whether these guesses raise or lower the score. With −0.5 for a wrong answer, guessing helps only if more than one in three is correct.
- **AI Coach.** It looks at speed, skipped questions, marks lost to wrong answers, repeated mistakes and regular practice, and gives advice on each. The plan has steps with minutes and start buttons. Our code calculates every number; Gemini only writes the text.
- **Streak, badges and leaderboard.** Finishing an exam, reading ten distinct questions, reviewing ten flashcards or playing a quiz game adds a day to the streak. The calendar shows twelve weeks of activity by Dhaka date. Untimed reading leaves scores and rankings unchanged. The leaderboard starts again every Saturday and counts only the latest answer to each question. Others see a first name and an initial, and everyone can hide.

Design and use

- **Bangla first, English on one tap.** The home page shows the Bangla date and a two-week rotation of literary quotes and proverbs. Each language has its own selections. The date changes at midnight in Dhaka.
- **Neobrutalist design** with thick outlines, hard shadows and one bright colour for each part of the app, in light and dark. Yellow buttons show the next step. Green and red only mean correct and wrong, always together with a word, a sign or stripes.
- **Navigation.** On a phone a round bar near the thumb leads to the main pages, and "More" opens the full menu. Every page has a Back button that opens the page before it. A running exam asks before it is left, and Home offers to continue it.
- **Offline answers.** Without a connection the answers stay on the phone and are sent when the connection returns.
- **Demo exam.** Visitors can answer questions on the first page and take a five-minute exam at `/try` without an account. Nothing is stored.

Trust and business

- **Reading and practice.** The Coach links to the BPSC syllabus PDF. A reading task opens the planned subject and topic. Choose a subject in Search to expand a short reading exercise and links to specific articles, textbooks and PDFs. [Reading list](web/src/lib/reading.ts) contains the Bangla and English labels. External resources keep their original language.
- **Checked sources.** 519 references cover 461 of the 895 seeded questions, including all 50 supplied questions. These include direct links to the ILO, FAO, NOAA, UNDRR and IETF. The remaining 434 questions have explanations and topic notes without an external citation. The marked sheet, flashcards, reading view and vault separate answer citations from the Bangla note for the exact subject and topic.
- **Maintaining the notes.** Edit [lessons.json](web/src/lib/lessons.json). From `web`, run `npm run build`, `npx playwright install chromium`, then `node scripts/study-pdfs.mjs`. Commit the regenerated files in `web/public/study`. The order of the lessons determines the PDF page numbers.
- **Problem reports.** Learners report wrong questions, and editors fix them.
- **Partner codes.** A coaching centre shares its code. Learners pay less, and the admin sees what the partner earned.
- **Funnel.** The admin sees how many learners reach a limit, open the checkout and pay.

![Admin overview on a desktop screen](docs/screenshots/admin.png)

## Assumptions

The brief leaves some points open. These are our decisions:

| Open point | What we assumed |
|---|---|
| Pass mark | 50%. The Public Service Commission publishes no fixed mark for the Preliminary, so an admin can change it. |
| "Limited daily practice" (Free) | Three Quick Commute Runs, one Full Mock Exam, five sets of ten questions, five past BCS sets, three custom quizzes, five challenges, 20 flashcards and five quiz games a day. Searching and reading have no limit. The day ends at midnight in Dhaka. |
| Full mock tests are part of Pro | Pro has no limit. Free gets one a day, because learners decide for Pro after they have felt a real exam. An admin can set this number to 0 on the page "Exam rules and limits", and full mocks are Pro only again. |
| "Basic results" (Free) | Score, subjects and every answer with its explanation. Topics, progress over time, the target planner and Guess Coach belong to Pro. |
| Past BCS questions | The brief names no past papers. The original papers are not free to copy, so we test the same facts in our own words. Papers until the 34th BCS had 100 questions, since the 35th they have 200. The special exams for doctors and teachers are left out. |
| "Until mastered" | Two correct answers in a row. One lucky guess is not enough. |
| Challenge | Everyone has one attempt. More points win, and with equal points the faster one. The link is open for a week. |
| Leaderboard | A learner is shown with a first name and an initial and can leave at any time. Staff accounts never appear. |
| Questions of a mock | Spread over the subjects like the marks in the official 200-mark syllabus. Questions the learner has seen least come first. |
| Fewer than 100 questions | Our past BCS questions fill the exams, see [the seed command](#the-seed-command). With too few questions the exam gets shorter, and so does its time. |
| Score below zero | The score is shown as it is, for example −8. The percentage stops at 0. |
| Closed browser | The exam goes on and ends by itself on the server. All answers saved until then count. |
| Changed rules | They apply to exams that start later. A running exam keeps the rules it started with. |
| Average and best score | Vault retries do not count, because the learner has seen these questions before. |
| Skipped questions | They go to the Mistake Vault, and "Explain simply" works for them too. |
| Payment | One payment for a fixed time, without automatic renewal. Plans and prices are our own proposal. |
| Staff | Besides admins there are editors, who can only manage questions, subjects, topics and problem reports. |
| Language | The learner app is in Bangla and English. Questions stay in the language of the dataset. The admin app is in English. |

## Architecture

[![System architecture](docs/architecture/system-architecture.png)](docs/ARCHITECTURE.md)

The page [System architecture](docs/ARCHITECTURE.md) explains the picture: the modules, three journeys through the system, what happens when a part fails, and how it grows. In short:

```mermaid
flowchart LR
    P[Phone or computer] -->|one address, first-party cookies| W[Next.js web app<br/>Vercel]
    W -->|/api/* is passed on| L{{Load balancer<br/>Nginx or Render}}
    L --> A1[Go API copy 1]
    L --> A2[Go API copy 2]
    A1 & A2 --> D[(PostgreSQL<br/>Neon)]
    A1 & A2 -.optional.-> R[(Redis<br/>cache and counters)]
    A1 & A2 -.with fallback.-> G[Gemini API]
```

The API is a **modular monolith**: one program with ten modules (`identity`, `billing`, `catalog`, `exam`, `vault`, `insight`, `quick`, `challenge`, `ai`, `admin`). Modules never import each other. They talk through small interfaces in [`contracts`](api/internal/contracts/contracts.go), and [a test](api/internal/platform/platform_test.go) fails when somebody breaks this rule. This gives the clear borders of microservices with the simple operation and real transactions of one program.

### Why this stack

| Choice | Reason |
|---|---|
| **Go** | One small binary that starts fast and needs little memory, which suits a free 512 MB server. Easy concurrency for timers and parallel requests. |
| **PostgreSQL** | Exams, payments and vault items are related data. Unique indexes and checks enforce the hardest rules even if the code has a bug. |
| **Next.js + Tailwind** | Fast first page on slow phones, and one small design system for phone and desktop. |
| **Redis, optional** | Needed only when several copies of the API share counters and cache. With one copy, memory does the same job. |
| **Gemini, optional** | Free tier. Without a key the built-in coach answers, so the feature never breaks. |

The design decisions, patterns, caching rules and growth path are in the [SDD](docs/sdd/sdd.pdf).

## Database

The first 20 tables are in [`00001_init.sql`](api/migrations/00001_init.sql), with a comment on each. Later changes are small numbered files [next to it](api/migrations), which run by themselves when the API starts. The main tables:

```mermaid
erDiagram
    users ||--o{ subscriptions : has
    users ||--o{ payments : makes
    plans ||--o{ payments : "is bought in"
    coupons |o--o{ payments : "lowers the price of"
    payments |o--o| subscriptions : creates
    subjects ||--o{ topics : contains
    topics ||--o{ questions : contains
    users ||--o{ attempts : takes
    exam_configs ||--o{ attempts : "gives rules to"
    attempts ||--|{ attempt_questions : contains
    questions ||--o{ attempt_questions : "is asked in"
    users ||--o{ vault_items : collects
    questions ||--o{ vault_items : "waits in"
    questions ||--o{ ai_explanations : "is explained by"
    questions ||--o{ question_sources : "is confirmed by"
    users ||--o{ flashcards : repeats
    questions ||--o{ flashcards : "is learned with"
    users ||--o{ ai_strategies : receives
    users ||--o{ challenges : invites
    challenges ||--o{ challenge_players : "is played by"
    attempts ||--o| challenge_players : "is the try of"
```

Three rules live in the database itself, so no race condition can break them:

- a learner has at most one running exam per mode (partial unique index);
- an attempt keeps its own copy of the rules and the answer key, so later edits cannot change an old result;
- a payment creates at most one subscription (unique key).

## API

The API speaks JSON under `/api/v1`. The [API reference](docs/API.md) describes every address with its body, answers, limits and error codes. The most important ones:

| Address | What it does |
|---|---|
| `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` | account and session |
| `GET /me`, `PUT /me/goal`, `GET /subscription` | profile, study goal, subscription dates |
| `GET /plans`, `POST /checkout`, `POST /checkout/{id}/complete` | plans and simulated payment |
| `GET /exams`, `POST /attempts`, `PATCH /attempts/{id}/answers`, `POST /attempts/{id}/submit` | start an exam, save answers, finish it |
| `GET /attempts/{id}/result`, `GET /analytics/overview` | results and progress |
| `GET /vault/shelves`, `GET /vault`, `GET /cards` | Mistake Vault, flashcards |
| `GET /question-bank`, `GET /study` | filter by subject, topic and exam, read explanations or search with `?q=` |
| `PUT /study/{id}/read` | record a question once per study day |
| `POST /challenges`, `GET /challenges/{code}`, `POST /challenges/{code}/start` | invite a friend, see the board, play |
| `GET /streak`, `GET /leaderboard`, `PUT /me/board` | streak, leaderboard, hide me from the leaderboard |
| `POST /ai/explain`, `/ai/study-strategy`, `/ai/ask` | AI for Pro learners |
| `/admin/...` | questions, subjects, topics, users, subscriptions, results, rules, limits, plans |

Every error has the same form: `{"error": {"code", "message", "fields", "request_id"}}`.

## Subscription limits

| | Free | Pro |
|---|---|---|
| Quick Commute Run | 3 a day | unlimited |
| Full Mock Exam | 1 a day | unlimited |
| Daily Practice (10 questions) | 5 a day | unlimited |
| Past BCS Practice (1 to 200 questions or a whole exam) | 5 a day | unlimited |
| Custom Quiz | 3 a day with up to 20 questions | unlimited, up to 100 questions, also from the vault |
| Challenge | 5 a day | unlimited |
| Search, reading past questions with answers | unlimited | unlimited |
| BCS 200 Model Test | no | unlimited |
| Flashcards, quiz games | 20 cards and 5 games a day | unlimited |
| Mistake Vault | collects mistakes | retry until mastered |
| Streak, badges, leaderboard | yes | yes |
| Results | score, subjects, all answers | also topics, lost marks, target planner, Guess Coach |
| AI: explanations, study plan, questions to AI Coach | no | 30 requests a day |

- Every limit is checked **in the API**. Hiding a button is never the protection. The answer is HTTP 402 with a code such as `PLAN_LIMIT`, and the app shows the plans.
- A day starts at midnight in Dhaka.
- An admin can change these numbers under "Exam rules and limits", without a new release. The first page and the plans page read them from the API (`GET /exam-rules` and `GET /quick-rules`), so they always show what is true.
- Pro status is calculated from the subscription dates, so it ends by itself on the expiry date. A renewal starts when the current period ends, so no paid day is lost.

**Checkout.** The payment page is a simulation and says so. It never asks for a card number, PIN or OTP. It has the three outcomes of a real gateway: paid, failed and cancelled. The price always comes from the server, and pressing "Pay" twice creates one subscription. A real provider such as SSLCommerz can be added behind the `Gateway` interface.

## Mistake Vault logic

1. When an exam ends, every wrong or skipped question enters the vault in the same transaction as the result.
2. A retry takes up to 20 active questions, the ones not seen for the longest time first. It can be limited to a subject, a topic or a set: missed three times or more, one right answer missing, left empty, not seen for a week, marked for review.
3. A correct answer adds one to the streak. A wrong or skipped answer sets it back to zero.
4. Two correct answers in a row make the question **mastered**. An admin can change this number.
5. Missing a mastered question in any later exam makes it active again.

Correct answers in other exams count too, because knowing the answer matters more than where it was given.

## AI and its fallback

```mermaid
flowchart LR
    B[Explain simply] --> C{Pro, own exam,<br/>answer missed?} -->|yes| S{Stored answer?}
    S -->|yes| O[Show it]
    S -->|no| Q{Daily quota left<br/>and key set?}
    Q -->|yes| G[Gemini] -->|valid JSON| K[Store and show]
    G -->|error, timeout, bad format| F[Built-in coach]
    Q -->|no key| F --> O
```

- **The key stays on the server.** It is read from `GEMINI_API_KEY` in the Go API. The browser never receives it, and CI searches the browser files for it.
- **Fallback mode.** Without a key, or when Gemini fails twice or writes something too long, unreadable or in the wrong language, the built-in coach answers: with a hand-written everyday example for each question, a plan calculated from the learner's results, and an answer to typed questions by their key words. After three failures in a row, Gemini is skipped for a minute, so learners do not wait for a broken service.
- **Our code decides, the AI writes.** For the study plan the API itself chooses the weak subjects, their order, the numbers, the steps of each day and the advice on guessing. Gemini only writes the headline, a short letter, tips and tasks around these facts. In a live test it had claimed that 39% is below 33%.
- **Sources come from people.** Language models often invent addresses, and Google Search in the Gemini API is not part of the free tier. So the links under an explanation come from our question bank. Admins can change them for each question.
- **Saving cost.** An explanation is stored for the question, the chosen option and the language. The next learner with the same mistake gets it at once. Answers also store the version of our instructions, so after a change old answers are replaced by themselves.
- **Privacy.** Prompts contain question text, numbers and the question that a learner types, never a name or email. The page asks learners to leave out personal details. On the free tier Google may use this content to improve its products.
- Each answer says whether the AI or the built-in coach wrote it.

## Tests

```bash
cd api && go test ./...          # unit, architecture and integration tests
cd web && npm test               # exam logic, offline answers, translations
cd web && npx playwright test    # a real browser on a phone and a desktop screen
node deploy/load-test.mjs        # 100 learners at the same time
node deploy/load-test.mjs 300 model_test   # stress test: 300 learners, 200 questions each
```

- The integration tests use the real router and a real PostgreSQL. Set `TEST_DATABASE_URL=postgres://bcs:bcs@localhost:5433/bcs?sslmode=disable` while `devdb` runs; without it they are skipped.
- One test walks through **every** route and checks it as a visitor, learner and editor, so a new route without protection fails the build.
- The browser tests need the running app. They cover the pages for visitors, registration, search, own quizzes, a challenge between two learners, a full exam with a refresh, lost connection, time running out, payment, vault, AI, all admin pages, WCAG AA accessibility and keyboard use.
- Load test on one laptop with a local database. 300 learners started the 200-question BCS Model Test together and each saved an answer every half second, 12,000 in total. 95% of the answers were saved in under 50 ms and 95% of the exams started in under 150 ms. Afterwards all of them opened their result, streak, leaderboard and question bank and searched for a word, 95% in under 60 ms. Nobody saw an error. The free servers are slower, mostly because of the distance.
- [GitHub Actions](.github/workflows/ci.yml) runs these tests, except the load test, on each push, scans for known vulnerabilities, and starts the Docker system with two API copies.

## Project structure

```text
api/                 Go API
  cmd/               server, seed, devdb
  internal/app/      connects the modules, all routes, integration tests
  internal/modules/  identity billing catalog exam vault insight quick challenge ai admin
  internal/platform/ config, database, cache, sessions, HTTP helpers
  migrations/        database schema
  seed/              question files
web/                 Next.js app
  src/app/           pages
  src/components/    screens and shared parts, admin/ for staff
  src/lib/           API client, exam logic, offline answers, translations
  scripts/           writes the questions of the first page from the CSV files
  public/            icon and walkthrough film
  e2e/               browser tests
deploy/              Nginx load balancer, smoke test, load test
docs/                system architecture, SRS, SDD, API, deployment, code tour
```

## Settings

All variables are explained in [`api/.env.example`](api/.env.example) and [`web/.env.example`](web/.env.example). They contain no real keys. The API refuses to start in production with a short or example signing key.

## Known limits

- The payment is simulated, as the brief allows.
- There is no "forgot password" email yet, because it needs a mail provider.
- The free server sleeps after 15 quiet minutes. The first request then takes up to a minute, and the app says so.

## Licence and sources

- **50 questions** were supplied by MARKORA SOLUTIONS for this assessment.
- **845 past BCS questions** test facts that the 27th to 50th BCS asked. The wording, the options, the explanations and the examples are our own, and the app says so. The original question papers are not part of this repository.
- **Original papers** can be added by an admin with the CSV import on the Questions page, if you have the right to use them. The column `bcs_no` holds the number of the exam. A whole paper with 200 questions then appears in the list of past exams and can be taken in two hours; `TestWholePaperImport` checks this.
- The fonts Hind Siliguri and Baloo Da 2 use the SIL Open Font License.

 This is an independent practice app and is not connected with the Bangladesh Public Service Commission.
