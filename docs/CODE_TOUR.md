# Code tour

Read this first if you want to understand or change the code. Follow the numbers in order: about 15 files explain the whole system.

## The idea in one minute

- The **browser** draws screens and keeps answers safe while the phone is offline. It decides nothing.
- The **API** decides everything: who may do what, what time it is, and how many marks an answer gives.
- The **database** enforces the rules that must never break, even with a bug in the code.

Each module in `api/internal/modules/` has the same four parts, so you always know where to look:

| File | Job |
|---|---|
| `handler.go` | reads the request, writes the answer. No decisions |
| `service.go` | the rules |
| `repository.go` | the SQL |
| a file such as `marking.go` or `pricing.go` | pure calculations, easy to test |

**How to read the code.** Every function and every screen component starts with a line that says what it does. API functions name their address, for example "start answers POST /attempts". Each file under `web/src/app` names the component that holds the page.

## Follow one exam through the code

1. **`api/cmd/server/main.go`** starts the program: settings, database, migrations, cache, server.
2. **`api/internal/app/app.go`** builds all modules and lists all routes. This is the map of the API.
3. **`api/internal/contracts/contracts.go`** holds the small interfaces between modules.
4. **`api/internal/modules/exam/service.go`, `Start`**: lock, check the limit, choose questions, store the end time.
5. **`api/internal/modules/exam/selector.go`**: `Share` splits 100 questions over the subjects by syllabus marks. `Pick` prefers questions the learner has seen least.
6. **`web/src/lib/examRunner.ts`**: the exam in the browser. It stores each tap on the phone first, then sends it.
7. **`exam/service.go`, `Save`**: stores a change only if it is newer than the stored one.
8. **`exam/service.go`, `Submit` and `finish`**: lock the exam, mark it, tell the vault. All in one transaction.
9. **`exam/marking.go`, `Mark`**: +1, −0.5, 0 with whole numbers.
10. **`exam/sweeper.go`**: ends exams whose learner closed the browser.
11. **`vault/vault.go`, `OnAttemptFinished`**: updates the streaks and keeps marked questions. **`vault/shelves.go`** sorts the vault by subject, topic and set.
12. **`insight/calc.go`**: subjects with the marks they lose, Guess Coach and `Project`, the expected score of the real exam. `readHabits` in `repository.go` measures how a learner works.
13. **`ai/chain.go`**: Gemini first, then the built-in coach. **`ai/plan.go`** calculates the goal, the findings and the seven days, **`ai/ask.go`** understands a typed question, and **`ai/gemini.go`** holds our instructions to Gemini and the request.
14. **`web/src/components/exam-screen.tsx`** and **`result-view.tsx`**: what the learner sees. **`web/src/lib/stats.ts`** holds the calculations of the result, progress and coach pages (`route` finds the easiest way to a target), and **`web/src/lib/bangla.ts`** the Bangla calendar and the metro stations.
15. **`api/internal/modules/exam/demo.go`** and **`web/src/components/mini-exam.tsx`**: the demo exam for visitors. It uses the same marking and the same screen parts, but stores nothing.
16. **`api/internal/modules/quick/service.go`**: flashcards and quick games. `choose` puts a deck together, `Review` moves a card to another box. The screens are `cards-page.tsx`, `rapid-page.tsx` and `match-page.tsx`, their rules `web/src/lib/quick.ts`.
17. **`exam/service.go`, `PastBank`** sorts the past questions by exam and by topic, and **`quick/study.go`** returns them for reading. The screens are `past-page.tsx` (folders and topics) and `past-set.tsx` (one exam or one topic).
18. **`insight/streak.go`** and **`insight/board.go`**: days in a row and the leaderboard. `listPlayers` holds the rule of the points in one SQL statement. The screens are `streak-page.tsx` and `board-page.tsx`.
19. **`catalog/search.go`**: the search that forgives spelling. `fold` makes words that sound the same equal, `find` ranks the questions. `search_test.go` is a list of examples.
20. **`challenge/service.go`**: two friends, the same questions. It asks the exam module through the interface `FixedExams` and never touches its tables. The screens are `challenge-page.tsx` (board) and `invite-page.tsx` (the link in a chat).
21. **`web/src/lib/quiz.ts`** and **`quiz-page.tsx`**: a custom quiz. In the API it is `check` and `Start` in `exam/service.go`. **`answer-sheet.tsx`**: the sheet with bubbles.
22. **`web/src/components/blocks.tsx`**: the colour blocks of the design. `shell.tsx` holds the menus, `features.ts` the text of the Features page.
23. **`api/internal/app/app_test.go`** and **`together_test.go`**: read like a list of promises. Start here to see what must never break.

## Questions a reviewer may ask

**Why is there no search server such as Elasticsearch?** The bank has 895 questions. A list of words in memory answers in less than a millisecond, needs no second system, and understands Bangla spelling better than a general search would without setup. The search is behind `QuestionBank.Search`, so it can be exchanged without touching other modules.

**Why did you not use `pg_trgm` of PostgreSQL?** It decides with the language settings of the database what a letter is. With some settings it ignores Bangla completely, and the free host and the laptop could then behave differently.

**What if two friends start a challenge at the same second?** Each start locks only its own learner. The primary key of `challenge_players` gives everybody one try. `TestParallelChallengeStarts` sends eight requests at once.

**How do I add another kind of exam?** One value for `exam_mode`, one row in `exam_configs`, one line in `contracts.Modes`, and a rule in `selector` if the questions are special. Migrations 10 and 11 show it for the custom quiz. Clock, saving, marking, vault and limits work without a change.

**How does the app know the score of the real exam?** For each subject it takes the marks per question of the last 20 exams and multiplies them with the marks in the official syllabus. The range has two parts: few practice answers say little, and the exam itself has good and bad luck. `TestProject` in `insight/calc_test.go` shows both. Expected marks and lost marks add up to 200, and `TestExpectedAndMissingMarksAddUp` checks it.

**When does a flashcard come back?** After 1, 2, 4, 8 or 16 days, depending on its box (Leitner system). A known card moves one box up, a forgotten one goes back to box 1. A second look on the same day does not move it up, because that only tests short-term memory.

**Can flashcards or the reading pages be used to cheat in an exam?** No. The questions of all running exams of a learner are left out of cards, games and reading pages. `TestCardsKeepARunningExamSecret` and `TestStudyShowsAnswersButNeverOfARunningExam` check this.

**How are the points of the leaderboard counted, and is that fair?** For each question only the latest answer of the week counts, with the marks of its exam (`DISTINCT ON` in `insight/board.go`). Repeating a known question brings nothing, a corrected mistake brings 1.5 marks. The week starts on Saturday in Dhaka. Equal points share a place.

**Will the leaderboard stay fast with many learners?** The list is calculated once a minute and kept in the cache, so 10,000 visitors cost one query. The index `idx_attempts_finished` finds the exams of the week. The next step for a very large number of learners is a table with points per learner and week, filled in `OnAttemptFinished`.

**What do other learners see of me?** The first name and an initial (`contracts.ShortName`), the target BCS and the points. Never an ID, an email address or the full name. `PUT /me/board` hides a learner.

**Why do the sources not come from the AI?** A model may write an address that looks right and does not exist. People chose our pages, and a script opened every one and searched it for the answer. The explanation says so.

**Why can a refresh not reset the timer?** The end time is one value in the database (`attempts.expires_at`). The browser gets `remaining_ms` and only counts down. It uses `performance.now()`, so changing the phone clock does nothing.

**Why are the questions of the first page inside the web app?** The free API server sleeps. With `web/src/lib/demo-questions.json` the first question is there at once. `node scripts/demo-questions.mjs` writes that file from the CSV files, and a test fails when the two differ. These 50 questions and answers are public anyway: they are part of this repository. The questions of real exams still come from the server without their answers.

**How can a running exam stop the Back button of the phone?** The browser has already gone back when it tells the page (`popstate`). `onStep` in `web/src/lib/back.ts` hears of it first, hides it from the router, returns to the exam and asks. It must be the first listener, so `web/src/instrumentation-client.ts` adds it before the router starts.

**What happens when the learner closes the browser?** Three independent paths end the exam: the browser at zero, the sweeper in the API, and any later read of the exam. The row lock and the status check make sure only one of them counts.

**What if somebody taps "Submit" twice, or on two phones?** The first request locks the attempt and finishes it. The second one sees that it is finished and returns the same result.

**How are the Free limits protected?** `Start` counts today's attempts inside a lock for this learner and mode. Ten parallel requests still create one exam. A test proves it (`TestParallelStartsCreateOneExam`).

**Why whole numbers for marks?** 0.1 + 0.2 is not 0.3 in floating point. In hundredths, 50% is exactly 50%.

**Why a modular monolith and not microservices?** Finishing an exam changes the attempt, the answers and the vault together. In one program this is one transaction. The borders between modules are still clear, and a test checks them, so `ai` could become its own service later.

**How does load balancing work without lost sessions?** The API copies remember nothing. Logins are signed cookies, exams are in the database, counters are in Redis. Any copy can answer any request.

**Where is the AI key?** Only in the environment of the API. It is sent to Google in a header and never logged. CI searches the browser files for it.

**What if the AI invents something?** The answer must have a fixed JSON form. The prompt contains the correct option and the explanation from our database, and the app shows who wrote the answer. The official explanation always stands above the AI text. Answers that are too long, contain foreign letters or come in the wrong language are refused.

**Why does the AI not decide the study plan?** On the live site Gemini claimed that 39% is below 33% and left out a weak subject. So `Strategy` in `ai/gemini.go` first takes the plan of the built-in coach, with the right subjects, order, numbers and advice on guessing. Gemini only writes the headline, tips and tasks around it. `TestGeminiCannotChangeTheFacts` checks this.

**What happens when Gemini is overloaded?** `twice` tries once more after half a second. Both tries together may take 12 seconds, or 20 for a whole study plan. Then the built-in coach answers.

**Which time zone do the dates use?** Always Dhaka, on the server and in the browser (`web/src/lib/dates.ts`). Otherwise a reviewer abroad would see other days in the charts than the server counted.

**Why argon2id and not bcrypt?** It needs memory as well as time, which makes guessing with graphics cards expensive.

## Small changes for a live review

| Task | Where |
|---|---|
| Change marks, time, question count, pass mark or limits | No code: Admin > Exam rules and limits |
| Three correct answers in a row for the vault | No code: Admin > Exam rules and limits > Other limits |
| Change how marks are calculated | `Mark` in `exam/marking.go`, then the table in `exam_test.go` |
| Change the order of vault questions | `DueQuestions` in `vault/shelves.go` (`SortFunc`) |
| Add a set to the vault | 1. a name in `contracts.go` 2. a case in `entry.in` and the lists in `vault/shelves.go` 3. `VAULT_SETS` in `types.ts` 4. title and text in `i18n.ts` |
| Start in English instead of Bangla | `current` and `useText` in `web/src/lib/i18n.ts` |
| Add sources to a question | No code: Admin > Questions > Edit. For the question files: `api/seed/sources.csv` |
| Add a field to the profile | 1. a new migration with the next free number, now `00010_….sql` 2. `identity/repository.go` 3. `service.go` (validation) 4. `types.ts` 5. `me-page.tsx` |
| Add a route | a method in `handler.go`, one line in `Private` or `Admin` of the same file. The permission test covers it by itself |
| Change a text | `web/src/lib/i18n.ts`, in English and Bangla. TypeScript reports a missing translation |
| Change a colour | the tokens at the top of `web/src/app/globals.css`. Each has a light and a dark value. Yellow (`marker`) shows the next step, so use it rarely. The bright blocks are `.tone-lime`, `.tone-sky` and so on, and `row` in `blocks.tsx` gives them their order |
| Change what makes a day count for the streak | `activeDays` in `insight/repository.go`; the badges are `milestones` in `insight/streak.go` and `steps` in `streak-page.tsx` |
| Change the points of the leaderboard | `listPlayers` in `insight/board.go`, then `TestLeaderboard` |
| Add a feature to the Features page | one entry in `web/src/lib/features.ts` in both languages |
| Change where Back leads | `parentOf` in `web/src/lib/back.ts`; the test next to it lists all pages |
| Change a daily limit | no code: log in as admin, page "Exam rules and limits". The start values are in `api/migrations/00005_free_limits.sql` and `00009_board_and_model_test.sql` |
| Add a payment provider | a new type with the `Gateway` interface in `billing/service.go` |
| Change what Gemini is told | the rules at the top of `ai/gemini.go`. Raise `explainVersion` or `planVersion`, so stored answers are written again |
| Change the waiting times of flashcards | `wait` in `quick/service.go` and `DAYS` in `play-page.tsx` |
| Add a past BCS question | No code: Admin > Questions, field "Asked in BCS number". For the question files: `api/seed/past_questions.csv` |
| Teach the built-in coach another question | one entry in `intents` in `ai/ask.go`: key words and an answer |
| Add an AI provider | a new type with the `Provider` interface in `ai/types.go`, passed to `NewChain` in `app.go` |

After each change run `go test ./...` in `api` or `npm test` in `web`.
