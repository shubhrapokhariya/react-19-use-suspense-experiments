const { sleep, html, out, dumpLogs } = require('./harness.js');
const React = require('react');
const { use, Suspense, useState, startTransition, act } = React;
const { createRoot } = require('react-dom/client');

let fetchCount = 0;
function fakeFetch(v, ms = 100) { fetchCount++; return new Promise(r => setTimeout(() => r(v), ms)); }

async function run(label, Comp, watchMs = 1000) {
  fetchCount = 0;
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root'));
  await act(async () => { root.render(<Suspense fallback={<p>loading</p>}><Comp /></Suspense>); });
  const t0 = html();
  await act(async () => { await sleep(watchMs); });
  out(`\n## ${label}\n initial: ${t0}\n after ${watchMs}ms: ${html()}\n fetch calls: ${fetchCount}`);
  dumpLogs(label);
  root.unmount();
}

(async () => {
  out('React', React.version);
  // E1 stable
  const stable = fakeFetch({ name: 'Ada' });
  await run('E1 stable module-level promise', function U(){ const u = use(stable); return <h1>{u.name}</h1>; });
  // E2 new promise each render
  await run('E2 use(fetch()) in render', function U(){ const u = use(fakeFetch({ name: 'Ada' })); return <h1>{u.name}</h1>; }, 1500);
  // E3 async IIFE
  await run('E3 async fn in render', function U(){ const u = use((async () => { const r = await fakeFetch({name:'Ada'}); return r; })()); return <h1>{u.name}</h1>; }, 1500);
  // E4 .then on cached
  const cache = new Map();
  const get = (id) => { if (!cache.has(id)) cache.set(id, fakeFetch({ name: 'Ada' })); return cache.get(id); };
  await run('E4 .then on cached promise', function U(){ const u = use(get(1).then(x => x)); return <h1>{u.name}</h1>; }, 1500);
  // E4b cached no then
  cache.clear();
  await run('E4b cached promise (fixed)', function U(){ const u = use(get(1)); return <h1>{u.name}</h1>; }, 500);
})();
