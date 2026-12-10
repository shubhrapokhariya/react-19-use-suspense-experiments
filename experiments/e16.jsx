// E16: a request the API accepts and never answers.
// Without a signal the Promise stays pending, the soft-capped cache keeps it (pending is never evicted),
// and the fallback never goes away. AbortSignal.timeout() inside the loader turns it into a rejection
// that reaches the Error Boundary, and the rejected entry stays cached until invalidate().
const { sleep, html, out } = require("./harness.js");
const React = require("react");
const { use, Suspense } = React;
const { createRoot } = require("react-dom/client");
const { ErrorBoundary } = require("react-error-boundary");
const { getCached } = require("./lib/promiseCache.cjs");

let calls = 0;
function neverAnswers(signal) {
  calls++;
  return new Promise((_, reject) => {
    if (signal)
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      });
  });
}

function Show({ cacheKey, load }) {
  return <p>{use(getCached(cacheKey, load))}</p>;
}

async function arm(label, cacheKey, load, watchMs) {
  calls = 0;
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById("root"), {
    onCaughtError() {},
    onUncaughtError() {},
  });
  root.render(
    <ErrorBoundary fallbackRender={({ error }) => <b>ERROR: {error.name}</b>}>
      <Suspense fallback={<i>LOADING</i>}>
        <Show cacheKey={cacheKey} load={load} />
      </Suspense>
    </ErrorBoundary>,
  );
  const timeline = [];
  for (let t = 5000; t <= watchMs; t += 5000) {
    await sleep(5000);
    timeline.push(`${t / 1000}s: ${html()}`);
  }
  out(`${label} | requests: ${calls} | ${timeline.join(" | ")}`);
  root.unmount();
}

(async () => {
  await arm(
    "No signal, watched 30s       ",
    "hang:no-signal",
    () => neverAnswers(),
    30000,
  );
  await arm(
    "AbortSignal.timeout(5000)    ",
    "hang:timeout",
    () => neverAnswers(AbortSignal.timeout(5000)),
    10000,
  );
  process.exit(0);
})();
