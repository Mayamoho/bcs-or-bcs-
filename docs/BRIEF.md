# Verification against the six assessment requirements

The [setup guide](../README.md) includes demo accounts, environment settings and the seed command. Use an isolated database for automated tests. The [integration suite](../api/internal/app/app_test.go) creates a fresh database for each run.

| Requirement | What a reviewer can check | Automated coverage |
| --- | --- | --- |
| 1. Account and subscription | Register and sign in. Check name, email, BCS batch and subscription in Account. Passwords use Argon2id. Sessions use short-lived JWTs and rotating refresh cookies. Free has quotas and basic results. Pro unlocks unlimited quick runs, full mocks, vault retries and AI. Simulated checkout records dates and handles failure, cancellation and expiry. | AccountLifecycle, RefreshTokenTheft, FreeLimits, BuyingPro, FailedAndCancelledPaymentsGiveNothing, ProEndsByItself and [checkout](../web/e2e/pro.spec.ts) |
| 2. MCQ bank | The supplied UTF-8 CSV contains five questions in each of ten subjects. The seed adds 845 questions on past BCS material. Both languages, four options and answer changes are supported. Full mocks draw 100 questions from the combined pool. | CSVImport, SeedIsRepeatable, AnswersCanChangeAndNewestWins, FullMockFollowsTheSyllabus and [bank](../web/e2e/bank.spec.ts) |
| 3. Exams | Full mock defaults to 100 questions and marks in 60 minutes. Quick Run defaults to 50 in 30 minutes. Correct answers earn 1, wrong answers lose 0.5, blanks score 0. Try previous and next, the palette, flags, reload, confirmation and timeout. The server owns the deadline. | MarkingMatchesTheBrief, LateAnswersAndExpiry, RulesApplyToNewExamsOnly, [exam](../web/e2e/exam.spec.ts) and [timer](../web/e2e/rules.spec.ts) |
| 4. Feedback | Results show points, percentage, pass status, correct, incorrect and unanswered counts, subject scores and Pro topic detail. Wrong and skipped questions go to the vault. Two consecutive correct retries establish mastery by default. | VaultMastery, VaultShelves, VaultRetriesDoNotRaiseTheScores, ProProgressPage and [study](../web/e2e/study.spec.ts) |
| 5. Pro coaching | Explain a missed answer, read the example and build a plan using weak topics and available time. Gemini lives in the API. Tests exercise a simulated provider and the local fallback. CI checks browser assets for server secrets. | ExplainSimply, StudyStrategy, CoachKnowsTheGoal, [AI module](../api/internal/modules/ai) and [CI](../.github/workflows/ci.yml) |
| 6. Administration | Check staff permissions, create and edit a subject, topic and MCQ, then delete in reverse order. Inspect accounts, subscriptions and results. Change duration, marks, question count and Free or Pro limits for subsequent exams. | EveryRouteChecksPermissions, SubjectAndTopicLifecycle, QuestionLifecycle, RulesApplyToNewExamsOnly and [admin](../web/e2e/admin.spec.ts) |

## Product decisions

- Free includes one full mock daily by default. Pro has unlimited full mocks. Admins can set the Free quota to zero.
- The payment screen simulates payment. No money changes hands.
- Subject reading is available without a paid plan. Direct citations appear where available. Wider reading is labelled separately.
- Browser tests use local accounts. Run the [load test](../deploy/load-test.mjs) only against a local API. Its timings describe that machine.

## Review by evaluation criterion

| Criterion | Marks | Where to verify |
| --- | ---: | --- |
| Requirement understanding | 10 | Six requirement rows above and the product decisions |
| Database and architecture | 15 | [Architecture](ARCHITECTURE.md), [migrations](../api/migrations) and the README data model |
| Backend, API and AI | 15 | [API contract](API.md), integration tests, AI provider and fallback tests |
| Frontend and mobile | 10 | [Phone layouts](../web/e2e/layout.spec.ts), accessibility scans and offline reading test |
| Core functionality and accuracy | 20 | Scoring, exam timer, negative marking, vault and entitlement tests |
| Security and error handling | 10 | Cookie and refresh tests, permission tests, rate limits, API secret scan and vulnerability checks |
| Code quality and testing | 10 | [CI](../.github/workflows/ci.yml), unit, integration, browser and load tests |
| Deployment and documentation | 5 | [Deployment](DEPLOYMENT.md), live smoke checks, seed instructions and demo credentials supplied privately |
| Live demonstration | 5 | [Walkthrough](https://bcs-or-bcs.vercel.app/walkthrough) and interactive review by the candidate |

These are the evaluation weights. The evaluator assigns the score.

## Submission checklist

- Reply to the original assessment email with the [public repository](https://github.com/Mayamoho/bcs-or-bcs-), [web app](https://bcs-or-bcs.vercel.app) and [API](https://bcs-or-bcs-api.onrender.com/readyz). Use the original Git history.
- Supply working Free, Pro and Admin logins privately. Confirm the current password before sending. Keep the private tester guide out of Git.
- The [README](../README.md) includes the setup, seed command, environment example, stack choices, schema, API links, subscription rules, vault logic and AI fallback.
