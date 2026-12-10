# React 19 `use()` and Suspense experiments

The test code behind **[React 19 use(): Why Your Component Never Loads (and 3 Ways to Fix It)](https://shubhra.dev/tutorials/react-19-use)**, Part 7 of the React 19 Deep Dive series.

Everything in the article's "What I tested" table comes from these scripts. Tested on React 19.3.1, react-dom 19.3.1, react-error-boundary 6.1.6, TanStack Query 5.108.5, Node 22 (jsdom 31 needs Node 22.22.2 or newer, 24.15 or newer, or 26+).

## Run it

```bash
npm ci
npm run all          # every experiment
npm run all e2       # one experiment (e1, e1b, e2 to e5, e7 to e16)
npm run cache-tests  # the Promise cache checks
```

The fake APIs use timers, so the numbers describe how React behaves, not how fast a network is.

## What each file shows

| File           | What it shows                                                                                                                                                                                                                                                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `e1`           | Stable Promise renders. `use(fetch())` and an async function in render never do. `.then()` on a cached Promise renders but warns. This one wraps rendering in `act()`, so its request counts are lower than in `e1b` and `e2`. Use those two for the counts                                                                                                  |
| `e1b`          | Same, watched for 3 seconds, with request counts                                                                                                                                                                                                                                                                                                             |
| `e2`           | **The 103 requests.** 100ms latency for 10 seconds, no warning. The 0ms and microtask variants render and warn. Re-render flashes with `.then()`, none with a cached Promise                                                                                                                                                                                 |
| `e3`           | Rejected Promise with and without an Error Boundary, `try/catch` around `use()`, transitions keeping old content, `use(Context)` and `useContext` after an early return, a Promise in Context                                                                                                                                                                |
| `e4`           | Retry with a new Promise vs boundary reset only, pending entries growing the cache, reading `promise.status` yourself (uses a simpler cache that doesn't set `promise.status`)                                                                                                                                                                               |
| `e5`           | Reveal time for a 100ms Promise, already-resolved Promises with and without `status`, hover preload timing, retry                                                                                                                                                                                                                                            |
| `e7`           | The soft-capped cache inside a full profile page: retry, refresh, eviction                                                                                                                                                                                                                                                                                   |
| `e8`           | TanStack Query `useSuspenseQuery`                                                                                                                                                                                                                                                                                                                            |
| `e9`           | `use(browser())` on the server: fallback in the HTML, cookie bypass, shell error without Suspense                                                                                                                                                                                                                                                            |
| `e10`          | A bare `useState(() => getUser())` runs on the server, `use(browser())` first keeps it off                                                                                                                                                                                                                                                                   |
| `e11`          | `use(browser())` after hydration: the server HTML holds the fallback, the browser renders the content, `use()` returns `undefined`, no `onRecoverableError`                                                                                                                                                                                                  |
| `e12`          | A rejected Promise during streaming SSR: the server HTML holds the Suspense fallback and a client-render marker, not the Error Boundary UI. On the client, a retry that succeeds renders the content (1 `onRecoverableError`), and a retry that fails again shows the Error Boundary UI                                                                      |
| `e13`          | The article's final example run as written: server HTML is only the skeleton and `getUser()` never runs there, hydration loads the data with no `onRecoverableError`, Refresh keeps old data visible, and a failed refresh recovers with Try again                                                                                                           |
| `e14`          | Cache policies under test: a cached loader call in render (1 request), a pending entry evicted 10ms after creation (25 to 30 requests in 3s, never renders), a rejected entry deleted while the component looks it up in render (25 to 30 requests, no error UI), and the same deletion with the Promise held in a parent's state (error UI after 1 request) |
| `e15`          | Hover preload with a keyed and an unkeyed Suspense boundary: about 400ms to content without a hover and a few ms with one, and a fallback only when the boundary is keyed and there is no hover                                                                                                                                                              |
| `e16`          | A request the API accepts and never answers. With no signal: 1 request, the fallback for the full 30 seconds, no error and no loop. With `AbortSignal.timeout(5000)` inside the loader: 1 request, then a `TimeoutError` reaches the Error Boundary                                                                                                          |
| `cache-tests/` | A rejected entry survives 60 inserts. 100 rejected + 20 fulfilled entries leave the cache at 101 (soft cap)                                                                                                                                                                                                                                                  |

## Things worth knowing

- **Dev build.** Everything runs against the development build of React (`NODE_ENV` is not set). The "uncached promise" and `try/catch` warnings only exist in development. `results/example-run-node22.txt` is a full run of `npm run all`, and `results/cache-tests-node22.txt` is the output of `npm run cache-tests`, so you can compare against both.
- **The 103 requests.** In `e2` the fake API answers in 100ms and the component never renders. I got 103 calls on my first run and 94 to 103 on later runs. The exact number depends on timer scheduling. The behavior doesn't change: the fallback stays and the console stays silent.
- **The instant-mock case is noisy.** With a 0ms timer, `e2` needed anywhere from a handful to a few dozen calls before the content showed up. It renders eventually and logs the uncached-promise warning, so don't read anything into the exact count. A `Promise.resolve()` was steady at 3.
- **Timings.** About 320 to 335ms to reveal a 100ms Promise (that includes Suspense's reveal throttle), about 400 to 430ms to show content after a click with no hover preload, and a few ms with one. They shift a little between runs.
- **Keyed boundary.** The hover-preload table in the article uses `<Suspense key={id}>` (`e5`, `e15`). With an unkeyed boundary a Transition keeps the previous content on screen, so no fallback shows (`e15`).
- **Two caches.** `experiments/lib/promiseCache.cjs` and `cache-tests/promiseCache.mjs` hold the same soft-capped cache from the article. It's a teaching cache, not a production data layer. `e4` uses a simpler cache (`experiments/lib/userCache.cjs`) on purpose, because it doesn't set `promise.status`.
- **Hover is simulated.** `e5` and `e15` call the cached loader directly 450ms before the click. They test the preload and cache behavior, not the `onMouseEnter` or `onFocus` handlers themselves.
- **`e16` is slow on purpose.** It watches a hanging request for 30 seconds, then a timed-out one for 10, so it takes about 40 to 70 seconds depending on the machine. `run.mjs` allows each experiment up to 120 seconds.
- **Console noise.** `e12` prints `Detected multiple renderers`, which comes from running the server and client renderers in one process. Some scripts print `The current testing environment is not configured to support act(...)`, which comes from the jsdom setup. Neither is the behavior being tested.
- **Error Boundary logs.** `e4`, `e5`, `e7` and `e12` print React's "The above error occurred in the <X> component" message. The harness prints the raw format string (`%o`, `%s`), so it looks garbled. It's React's normal caught-error log, not a failure.
- **Not a real browser.** Client tests run in jsdom and server tests use `renderToPipeableStream`. Check anything layout-related in a real browser.

Found a result that doesn't match the article? Open an issue with your Node version and the output.

MIT licensed.
