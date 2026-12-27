// Load test: many Pro learners take a 100-question mock at the same time.
// Usage: node deploy/load-test.mjs [learners]     (the API must run on this computer)
// It creates test accounts, so it only accepts a local address.
const API = (process.env.API_URL ?? "http://localhost:8000") + "/api/v1";
if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(API)) throw new Error("Use a local address only.");

const LEARNERS = Number(process.argv[2] ?? 100);
const ANSWERS = 40; // answers per learner, one every half second
// Targets from the SRS in milliseconds: 95 of 100 requests must be faster.
const targets = { start: 800, save: 300, submit: 1000 };
const times = { start: [], save: [], submit: [] };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** One learner from registration to the submitted exam. */
async function learner(i) {
  const run = Date.now();
  const address = `10.${run % 250}.${i >> 8}.${i & 255}`; // each learner has an own address, so rate limits do not mix
  let cookies = "";

  // Sends one request, keeps the cookies and measures the time when a key is given.
  async function call(method, path, body, key) {
    const begin = performance.now();
    const res = await fetch(API + path, {
      method,
      headers: { "Content-Type": "application/json", "X-Forwarded-For": address, cookie: cookies },
      body: body && JSON.stringify(body),
    });
    const answer = await res.json();
    if (key) times[key].push(performance.now() - begin);
    if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${answer.error?.code}`);
    const fresh = res.headers.getSetCookie().map((c) => c.split(";")[0]);
    if (fresh.length) cookies = fresh.join("; ");
    return answer;
  }

  // 1. A new account with a simulated Pro subscription.
  await call("POST", "/auth/register", { name: "Load Test", email: `load-${run}-${i}@example.test`, password: crypto.randomUUID(), target_bcs: 52 });
  const payment = await call("POST", "/checkout", { plan_code: "pro_week", method: "bkash", coupon_code: "", idempotency_key: crypto.randomUUID() });
  await call("POST", `/checkout/${payment.id}/complete`, { outcome: "succeeded" });

  // 2. Start the mock and answer.
  const { id } = await call("POST", "/attempts", { mode: "full_mock" }, "start");
  await sleep(i * 5); // people do not tap in the same millisecond
  for (let n = 1; n <= ANSWERS; n++) {
    const pause = sleep(500);
    const change = { position: n, selected_option: "ABCD"[n % 4], is_marked: false, is_guess: false, client_seq: n };
    await call("PATCH", `/attempts/${id}/answers`, { changes: [change] }, "save");
    await pause;
  }

  // 3. Submit.
  await call("POST", `/attempts/${id}/submit`, { changes: [] }, "submit");
}

const results = await Promise.allSettled(Array.from({ length: LEARNERS }, (_, i) => learner(i)));
const failed = results.filter((r) => r.status === "rejected");

let slow = false;
for (const [name, list] of Object.entries(times)) {
  list.sort((a, b) => a - b);
  const p95 = Math.round(list[Math.floor(list.length * 0.95)] ?? Infinity);
  slow ||= p95 > targets[name];
  console.log(`${name.padEnd(6)} ${String(list.length).padStart(5)} requests, 95% faster than ${p95} ms (target ${targets[name]} ms)`);
}
console.log(`${LEARNERS - failed.length} of ${LEARNERS} learners finished`);
if (failed.length) console.log("First problem:", failed[0].reason.message);
process.exit(failed.length || slow ? 1 : 0);
