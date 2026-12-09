// E14: what a cache policy does when components look the Promise up during render,
// and what changes when the Promise is held in an already-mounted parent's state.
const { sleep, html, out, dumpLogs } = require("./harness.js");
const React = require("react");
const { use, Suspense, useState } = React;
const { createRoot } = require("react-dom/client");
const { ErrorBoundary } = require("react-error-boundary");

function mount(el) {
  document.body.innerHTML = '<div id="root"></div>';
  const r = createRoot(document.getElementById("root"), {
    onUncaughtError() {},
    onCaughtError() {},
  });
  r.render(el);
  return r;
}
function withStatus(p) {
  p.status = "pending";
  p.then(
    (v) => {
      p.status = "fulfilled";
      p.value = v;
    },
    (e) => {
      p.status = "rejected";
      p.reason = e;
    },
  );
  return p;
}
function Show({ p }) {
  return <p>{use(p)}</p>;
}
const fallback = <i>LOADING</i>;
const errorUi = <b>ERROR</b>;

async function scenario(label, build, ms = 3000) {
  let calls = 0;
  const t0 = Date.now();
  const load = (fail) => {
    calls++;
    // Debug aid: E14_DEBUG=1 prints every request with its timestamp.
    if (process.env.E14_DEBUG)
      out(`  ${label[0]} request ${calls} at ${Date.now() - t0}ms`);
    // Safety stop: a runaway loop would otherwise hang until run.mjs times out.
    if (calls > 2000) {
      out(`${label}: runaway, more than 2000 requests, stopping`);
      process.exit(2);
    }
    return new Promise((res, rej) =>
      setTimeout(() => (fail ? rej(new Error("boom")) : res("USER")), 100),
    );
  };
  const r = mount(build(load));
  await sleep(ms);
  out(
    `${label}: requests in ${ms}ms = ${calls} | on screen: ${html() || "(empty)"}`,
  );
  r.unmount();
}

(async () => {
  // Lookup in render, same entry on every render
  await scenario("A cached loader call in render ", (load) => {
    const cache = new Map();
    const get = (k) => {
      if (!cache.has(k)) cache.set(k, withStatus(load(false)));
      return cache.get(k);
    };
    const C = () => <Show p={get(1)} />;
    return (
      <ErrorBoundary fallback={errorUi}>
        <Suspense fallback={fallback}>
          <C />
        </Suspense>
      </ErrorBoundary>
    );
  });

  // Pending entry removed 10ms after it was created
  await scenario("B pending entry evicted (lookup in render)", (load) => {
    const cache = new Map();
    const get = (k) => {
      if (!cache.has(k)) {
        cache.set(k, withStatus(load(false)));
        setTimeout(() => cache.delete(k), 10);
      }
      return cache.get(k);
    };
    const C = () => <Show p={get(1)} />;
    return (
      <ErrorBoundary fallback={errorUi}>
        <Suspense fallback={fallback}>
          <C />
        </Suspense>
      </ErrorBoundary>
    );
  });

  // Rejected entry deleted as soon as it fails, component looks it up in render
  await scenario("C rejected entry deleted (lookup in render)", (load) => {
    const cache = new Map();
    const get = (k) => {
      if (!cache.has(k)) {
        const p = withStatus(load(true));
        cache.set(k, p);
        p.catch(() => cache.delete(k));
      }
      return cache.get(k);
    };
    const C = () => <Show p={get(1)} />;
    return (
      <ErrorBoundary fallback={errorUi}>
        <Suspense fallback={fallback}>
          <C />
        </Suspense>
      </ErrorBoundary>
    );
  });

  // Same deletion policy, but the Promise is held in an already-mounted parent's state
  await scenario(
    "D rejected entry deleted (Promise held in parent state)",
    (load) => {
      const cache = new Map();
      const get = (k) => {
        if (!cache.has(k)) {
          const p = withStatus(load(true));
          cache.set(k, p);
          p.catch(() => cache.delete(k));
        }
        return cache.get(k);
      };
      function Parent() {
        const [p] = useState(() => get(1));
        return (
          <ErrorBoundary fallback={errorUi}>
            <Suspense fallback={fallback}>
              <Show p={p} />
            </Suspense>
          </ErrorBoundary>
        );
      }
      return <Parent />;
    },
  );
  dumpLogs("e14");
})();
