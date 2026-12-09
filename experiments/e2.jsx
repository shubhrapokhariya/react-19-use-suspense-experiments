const { sleep, html, out, dumpLogs } = require('./harness.js');
const React = require('react');
const { use, Suspense, useState } = React;
const { createRoot } = require('react-dom/client');
let fetchCount = 0;
function fakeFetch(v, ms) { fetchCount++; return ms === 'micro' ? Promise.resolve(v) : new Promise(r => setTimeout(() => r(v), ms)); }
async function run(label, Comp, watchMs = 10000, step = 2000) {
  fetchCount = 0;
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root'));
  root.render(<Suspense fallback={<p>loading</p>}><Comp /></Suspense>);
  const tl = [];
  for (let t = 0; t < watchMs; t += step) { await sleep(step); tl.push(`${t+step}ms:${html().includes('Ada')?'DATA':'fallback'}(fetches=${fetchCount})`); }
  out(`\n## ${label}\n ${tl.join(' | ')}`); dumpLogs(label); root.unmount();
}
(async () => {
  await run('E2 10s, 100ms latency', function U(){ const u = use(fakeFetch({ name: 'Ada' }, 100)); return <h1>{u.name}</h1>; });
  await run('E2 0ms timer', function U(){ const u = use(fakeFetch({ name: 'Ada' }, 0)); return <h1>{u.name}</h1>; }, 2000, 1000);
  await run('E2 microtask Promise.resolve', function U(){ const u = use(fakeFetch({ name: 'Ada' }, 'micro')); return <h1>{u.name}</h1>; }, 2000, 1000);
  // E4 rerender behaviour
  const cache = new Map();
  const get = (id) => { if (!cache.has(id)) cache.set(id, fakeFetch({ name: 'Ada' }, 100)); return cache.get(id); };
  let bump;
  function Parent(){ const [n,setN]=useState(0); bump=()=>setN(x=>x+1); return <Suspense fallback={<p>loading</p>}><U n={n}/></Suspense>; }
  function U({n}){ const u = use(get(1).then(x=>x)); return <h1>{u.name} {n}</h1>; }
  fetchCount = 0; document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root')); root.render(<Parent/>);
  await sleep(500); out('\n## E4 rerender: after mount', html());
  // observe synchronously-ish after bump
  const seen = new Set();
  const mo = new window.MutationObserver(() => seen.add(html()));
  mo.observe(document.getElementById('root'), { childList: true, subtree: true, characterData: true });
  for (let i=0;i<3;i++){ bump(); await sleep(200); }
  out(' states seen during 3 re-renders:', [...seen].join(' || ')); dumpLogs('E4 rerender'); root.unmount();
  // E4b cached promise rerender
  function U2({n}){ const u = use(get(1)); return <h1>{u.name} {n}</h1>; }
  function Parent2(){ const [n,setN]=useState(0); bump=()=>setN(x=>x+1); return <Suspense fallback={<p>loading</p>}><U2 n={n}/></Suspense>; }
  document.body.innerHTML = '<div id="root"></div>';
  const r2 = createRoot(document.getElementById('root')); r2.render(<Parent2/>); await sleep(300);
  const seen2 = new Set(); const mo2 = new window.MutationObserver(() => seen2.add(html()));
  mo2.observe(document.getElementById('root'), { childList: true, subtree: true, characterData: true });
  for (let i=0;i<3;i++){ bump(); await sleep(200); }
  out('\n## E5 cached promise re-render states:', [...seen2].join(' || ')); dumpLogs('E5'); r2.unmount();
})();
