const { sleep, html, out, dumpLogs } = require('./harness.js');
const React = require('react');
const { use, Suspense } = React;
const { createRoot } = require('react-dom/client');
let fetchCount = 0;
function fakeFetch(v, ms = 100) { fetchCount++; return new Promise(r => setTimeout(() => r(v), ms)); }
async function run(label, Comp, watchMs = 3000) {
  fetchCount = 0;
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root'));
  root.render(<Suspense fallback={<p>loading</p>}><Comp /></Suspense>);
  const timeline = [];
  for (let t = 0; t <= watchMs; t += 250) { await sleep(250); timeline.push(`${t+250}ms:${html().includes('Ada')?'DATA':'fallback'}(fetches=${fetchCount})`); }
  out(`\n## ${label}\n ${timeline.join(' | ')}`);
  dumpLogs(label);
  root.unmount();
}
(async () => {
  out('React', React.version, 'NODE_ENV', process.env.NODE_ENV);
  await run('E2 use(fetch()) in render', function U(){ const u = use(fakeFetch({ name: 'Ada' })); return <h1>{u.name}</h1>; });
  await run('E3 async fn in render', function U(){ const u = use((async () => await fakeFetch({name:'Ada'}))()); return <h1>{u.name}</h1>; });
  const cache = new Map();
  const get = (id) => { if (!cache.has(id)) cache.set(id, fakeFetch({ name: 'Ada' })); return cache.get(id); };
  await run('E4 .then on cached promise', function U(){ const u = use(get(1).then(x => x)); return <h1>{u.name}</h1>; });
  // E2 with slower network 400ms
  await run('E2-slow use(fetch()) 400ms', function U(){ const u = use(fakeFetch({ name: 'Ada' }, 400)); return <h1>{u.name}</h1>; });
})();
