// E15: does a click inside startTransition show a fallback? It depends on whether the Suspense boundary has a key.
// The hover is simulated: get(2) calls the cached loader directly 450ms before navigating, with no mouse event.
const { sleep, html, out, dumpLogs } = require("./harness.js");
const React = require("react");
const { use, Suspense, useState, startTransition } = React;
const { createRoot } = require("react-dom/client");

function withStatus(p) {
  p.status = "pending";
  p.then((v) => {
    p.status = "fulfilled";
    p.value = v;
  });
  return p;
}
const delay = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));

async function run(keyed, hover) {
  document.body.innerHTML = '<div id="root"></div>';
  const cache = new Map();
  const get = (id) => {
    if (!cache.has(id)) cache.set(id, withStatus(delay(400, "user-" + id)));
    return cache.get(id);
  };
  let nav;
  function Prof({ id }) {
    return <h1>{use(get(id))}</h1>;
  }
  function App() {
    const [id, setId] = useState(1);
    nav = (n) => startTransition(() => setId(n));
    return (
      <Suspense key={keyed ? id : "same"} fallback={<i>fb</i>}>
        <Prof id={id} />
      </Suspense>
    );
  }
  const r = createRoot(document.getElementById("root"));
  r.render(<App />);
  await sleep(1000);
  if (hover) {
    get(2);
    await sleep(450);
  }
  const seen = [];
  const mo = new window.MutationObserver(() => {
    const h = html();
    if (seen[seen.length - 1] !== h) seen.push(h);
  });
  mo.observe(document.getElementById("root"), {
    childList: true,
    subtree: true,
    characterData: true,
  });
  const t = Date.now();
  nav(2);
  while (!html().includes("user-2")) await sleep(1);
  const ms = Date.now() - t;
  mo.disconnect();
  out(
    `${keyed ? "keyed  " : "unkeyed"} boundary, ${hover ? "hover first" : "no hover   "}: ${ms}ms to content | fallback shown: ${seen.some((s) => s.includes("fb"))}`,
  );
  r.unmount();
}

(async () => {
  await run(true, false);
  await run(true, true);
  await run(false, false);
  await run(false, true);
  dumpLogs("e15");
})();
