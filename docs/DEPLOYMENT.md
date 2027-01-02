# Deployment

Everything below uses free plans.

| Part | Host | Why |
|---|---|---|
| Database | [Neon](https://neon.com) | Free PostgreSQL that sleeps when nobody uses it |
| API | [Render](https://render.com) | Runs our Docker image, deploys after the tests pass |
| Web app | [Vercel](https://vercel.com) | Made for Next.js |

> Vercel's free Hobby plan is for non-commercial use. It fits this assessment. Move to a paid plan, or host the web image elsewhere, before you sell subscriptions.

## 1. Database

1. Create a Neon project. Choose the region closest to the API (Singapore).
2. Copy the connection string and turn **Connection pooling off**. The address must *not* contain `-pooler`, because migrations hold a lock on one connection.

## 2. API

1. In Render choose **New > Blueprint** and select this repository. Render reads [`render.yaml`](../render.yaml).
2. Fill in the values it asks for:

| Variable | Value |
|---|---|
| `DATABASE_URL` | the Neon address |
| `APP_ORIGIN` | the address of the web app. If you know it already, for example `https://bcs-or-bcs.vercel.app`, enter it. Otherwise enter `https://example.com` and correct it in step 3 |
| `SEED_DEMO_PASSWORD` | your own password for the three test accounts. Not the one from the README. After a change the new password works from the next start of the API |
| `GEMINI_API_KEY` | optional, from [Google AI Studio](https://aistudio.google.com/apikey). To add it later: **Environment > Edit > Add variable** in Render. The log then says `"ai":true` at the next start |
| `REDIS_URL` | leave empty for one copy of the API |

3. When the service is live, `https://YOUR-API.onrender.com/readyz` answers `{"ready":true,"version":"5e4750a"}` with the first letters of the running commit. The tables, questions and accounts exist already.

## 3. Web app

1. In Vercel import the repository and set **Root Directory** to `web`.
2. Add the variable `API_URL` = `https://YOUR-API.onrender.com` **before** the first build. It is read while building, so redeploy after a change.
3. Deploy, copy the address, and put it into `APP_ORIGIN` in Render (without a slash at the end).
4. Optional: under **Settings > Deployment Checks** select the CI jobs. Vercel then publishes a version only after they are green.

## 4. Check it

```bash
./deploy/smoke-test.sh https://YOUR-APP.vercel.app
```

**Set the number of proxies.** Limits per address need the real address of the visitor. Each proxy on the way adds one entry to a list, and Render does not document how many there are.

1. Open the live site, then open the Render log.
2. Find a line with `"route":"/api/v1/plans"` and read its `"proxies"` value. On 27 December 2026 we saw `4` for visitors who came through Vercel, and `3` for calls straight to the API.
3. Set `TRUSTED_PROXY_HOPS` to the number for visitors who come through Vercel. `render.yaml` already says `4`.

Too low, and many visitors look like one, so registration may stop after ten people an hour. Too high, and somebody who calls the API directly could pretend to be many addresses. The limit per account works in both cases.

## Daily work

| Task | How |
|---|---|
| Release | Push to `main`. CI tests, then Render and Vercel deploy. Render looks only at the newest commit of a push and skips it when it changes nothing in `api/`. So push API changes last or alone, and compare `version` in `/readyz` |
| Undo a release | Render: **Events > Rollback**. Vercel: **Deployments > Instant Rollback** |
| Change the database | Add `api/migrations/00002_name.sql`. It runs at the next start. Only add columns and tables, so the old version keeps working during the release |
| Read logs | Render log, one JSON line per request. Search for the `request_id` that an error message shows |
| Watch numbers | `GET /metrics` with `Authorization: Bearer METRICS_TOKEN`, in Prometheus format |
| Back up | `pg_dump "$DATABASE_URL" -Fc -f backup.dump`. Neon can also restore a recent point in time |
| Change a secret | Change it in Render. After a new `JWT_SECRET` old login tokens stop working at once, and the app renews them by itself |

**Free hosting and monitoring**

A lightweight HTTP monitor can request `https://bcs-or-bcs-api.onrender.com/healthz` every five minutes. This endpoint returns 200 without querying Postgres. A separate manual check of `/readyz` verifies database readiness and reports the API revision. Render counts active hours across the workspace, so check the remaining allowance before enabling continuous monitoring. The [Render free service limits](https://render.com/docs/free) and [UptimeRobot plan details](https://help.uptimerobot.com/en/articles/11604710-who-should-use-uptimerobot-s-free-plan) apply. The static study page and PDFs work independently of API availability.

**Before a live demo** open the site a few minutes early, because the free server sleeps after 15 quiet minutes.

## Growing

1. **Second copy of the API:** a paid Render plan with two instances, plus `REDIS_URL` from [Upstash](https://upstash.com) (free tier). Counters and cache are then shared. The code does not change.
2. **Slower reports:** a read replica for the admin and progress queries.
3. **Very many answers:** partition `attempt_questions` by month.

The same picture runs on one computer with `docker compose up --build`: Nginx sends each request to the API copy with the fewest open requests. The header `X-Served-By` shows which copy answered:

```bash
curl -sI -X GET http://localhost:8080/api/v1/plans | grep -i x-served-by
```
