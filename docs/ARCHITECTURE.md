# System architecture

![System architecture: browser, Next.js on Vercel, load balancer, Go API with ten modules, PostgreSQL, and Redis, Gemini and a payment provider as optional parts](architecture/system-architecture.png)

The picture is also there as [SVG](architecture/system-architecture.svg), which stays sharp at every size. The [SDD](sdd/sdd.pdf) explains every table, flow and decision in detail. This page is the short version.

## What the system must do

| Need | Target | How the design reaches it |
|---|---|---|
| Marks are always right | no exceptions | Whole numbers, one transaction for marks and vault, the answer key frozen at the start |
| The clock is fair | same time for everybody | The end time is stored once, and only the clock of the database decides |
| Works on a bus | no lost answers | Answers wait on the phone and are sent when the network is back. The newest change wins |
| Feels fast | 95% of saves under 300 ms | Small requests, cached question list, no slow work inside a transaction |
| Grows with its users | more copies, same code | API copies hold no state. Redis shares cache and counters |
| Costs nothing for now | free plans only | One API program, one database, no queue and no search server |
| One person can run it | few moving parts | Modular monolith, one repository, automatic tests and releases |

## Why a modular monolith

One program is simple to run and gives real transactions: when an exam ends, the marks and the Mistake Vault change together or not at all. The price of a monolith is usually that everything grows together into one lump. Here a test prevents that: **a module never imports another module**. It asks for a small interface in [`contracts`](../api/internal/contracts/contracts.go), and [`app.go`](../api/internal/app/app.go) connects them. So any module can become a service of its own later by giving its interface a network version.

```mermaid
flowchart TB
    challenge -->|FixedExams| exam
    challenge -->|QuestionBank| catalog
    exam -->|QuestionBank| catalog
    exam -->|Entitlements| billing
    exam -->|VaultSource| vault
    exam -.->|AttemptObserver: the exam is over| vault
    quick -->|QuestionBank: search, reading| catalog
    quick -->|RunningPapers| exam
    quick -->|VaultSource| vault
    insight -->|AttemptCloser| exam
    insight -->|QuestionBank| catalog
    ai -->|StatsSource| insight
    ai -->|GoalSource| identity
    ai -->|Entitlements| billing
```

`admin` gives every module its settings and writes the change log. These arrows are left out to keep the picture readable.

## Three journeys

**An exam.** The page asks to start. The API locks the learner for this kind of exam, checks the daily limit, picks the questions and stores the end time. Each tap travels alone, with a number, so a late message cannot undo a newer one.

```mermaid
sequenceDiagram
    participant P as Phone
    participant A as Go API
    participant D as PostgreSQL
    P->>A: start an exam
    A->>D: lock, check the limit, store questions and end time
    A-->>P: questions without answers, time left
    loop every tap
        P->>P: keep the answer on the phone
        P->>A: change with a running number
        A->>D: save it if it is newer
    end
    P->>A: submit (or the sweeper does it when the time is over)
    A->>D: marks, vault and result in one transaction
    A-->>P: result with explanations
```

**A challenge.** Two friends play the same questions, but not at the same time. That needs no open connection between them, so it works on a free server and on a bad network.

```mermaid
sequenceDiagram
    participant A as Learner
    participant S as challenge module
    participant E as exam module
    participant B as Friend
    A->>S: create a challenge
    S->>E: pick ten questions for everybody
    S-->>A: link with a random code
    A->>B: sends the link in a chat
    B->>S: accept
    S->>E: start an exam with these questions
    E->>S: same transaction: note the player
    Note over A,B: each plays when there is time
    B->>S: open the board
    S-->>B: scores of the others only after the own exam
```

**A search.** Learners type fast and make spelling mistakes, in two scripts.

```mermaid
flowchart LR
    Q["রবিন্দ্রনাত"] --> F[Fold: letters that sound<br/>the same become one]
    F --> E{Word or its<br/>beginning known?}
    E -->|yes| R[Rank: question before topic,<br/>option and explanation]
    E -->|no| N[Words with one or two<br/>other letters] --> R
    R --> H[Hide questions of a<br/>running exam] --> L[List with answers]
```

The index lives in the memory of each API copy and is built from the database when it is needed. An edit in the admin app removes its version from the shared cache, so every copy builds a new one soon. With about 900 questions a search takes less than a millisecond.

## Where it runs

```mermaid
flowchart LR
    G[GitHub] --> CI[GitHub Actions<br/>API, web, browser, Docker]
    CI -->|green| R[Render<br/>Go API, Docker image]
    G --> V[Vercel<br/>Next.js]
    V -->|/api| R
    R --> N[(Neon<br/>PostgreSQL)]
    R -.-> M[Gemini]
```

`docker compose up` starts the same system on one computer, with Nginx as load balancer, two API copies and Redis. The build server does this on every push and checks that both copies answer. See [Deployment](DEPLOYMENT.md).

## What happens when a part fails

| Part | What the learner notices |
|---|---|
| Network of the phone | Nothing during an exam. Answers are kept and sent later |
| One API copy | Nothing. Another copy answers, because copies hold no state |
| Redis | Nothing. The database answers instead of the cache, a little slower |
| Gemini | The built-in coach answers, and the label says so |
| The browser is closed | The exam ends by itself, and all saved answers count |
| A release with a fault | The tests stop it, and the old version keeps running. Migrations only add things, so an old version can come back |
| PostgreSQL | The app says that the server does not answer and offers another try. This is the one part that cannot be missing |

## Growing

| Learners | What to change | Why it is enough |
|---|---|---|
| Today | one free API copy, one free database | A laptop with a local database served 300 learners in the 200-question test at once |
| Thousands a day | paid plans without sleep, two copies and Redis | Only settings change: `REDIS_URL` and the number of copies |
| Tens of thousands | connection pool, a read replica for results and the leaderboard | `insight` only reads, so it can use a copy of the database |
| More | points per learner and week as a table, `exam` as its own service, the search index in PostgreSQL or a search server | The interfaces in `contracts` already mark the places to cut |

## Decisions and their price

| Decision | What we give up | When to think again |
|---|---|---|
| Modular monolith | Parts cannot be scaled one by one | When one module needs far more computers than the others |
| The database clock and row locks decide | A short wait when two devices save at the same moment | When one learner really works on many devices at once |
| Search index in memory | A little memory in each copy, and a rebuild after an edit | Above some 50,000 questions. A search then still takes only about 5 ms, but building the index some seconds |
| Challenges without a live connection | No live race | When learners ask for it. The board already asks for news every 30 seconds |
| Leaderboard counted once a minute | It can be a minute old | When the query takes longer than a second |
| Payment only simulated | No income yet | Before the launch. A provider fits behind the `Gateway` interface |
