// A rejected Promise during streaming SSR, inside Suspense + an Error Boundary.
// Part 1: what the server sends. Part 2: what the client does when it takes over (retry succeeds, or fails again).
const { sleep, html, out, dumpLogs } = require('./harness.js');
const React = require('react'); const { use, Suspense } = React;
const { renderToPipeableStream } = require('react-dom/server');
const { hydrateRoot } = require('react-dom/client');
const { ErrorBoundary } = require('react-error-boundary');
const { Writable } = require('stream');

let side = 'server';          // which side is rendering
let clientShouldFail = false; // second scenario: the retry fails too
const server = new Promise((_, rej) => setTimeout(() => rej(new Error('kitchen fire')), 30)); server.catch(() => {});
const client = () => new Promise((res, rej) => setTimeout(() => clientShouldFail ? rej(new Error('still on fire')) : res('cooked'), 30));
let clientPromise;
function C() { return <p>{use(side === 'server' ? server : clientPromise)}</p>; }
const App = () => <main><ErrorBoundary fallbackRender={() => <p>BOUNDARY</p>}><Suspense fallback={<p>FALLBACK</p>}><C /></Suspense></ErrorBoundary></main>;

function ssr(el, errors) {
  return new Promise(resolve => {
    let b = ''; const w = new Writable({ write(c, _, cb) { b += c; cb(); }, final(cb) { cb(); resolve(b); } });
    const s = renderToPipeableStream(el, { onAllReady() { s.pipe(w); }, onError(e) { errors.push(e.message); } });
  });
}

async function hydrate(serverHtml, label) {
  document.body.innerHTML = '<div id="root"></div>'; // fresh container per scenario
  document.getElementById('root').innerHTML = serverHtml;
  const recoverable = [];
  clientPromise = client(); // created outside render, once
  side = 'client';
  hydrateRoot(document.getElementById('root'), <App />, { onRecoverableError: (e) => recoverable.push(e.message.slice(0, 60)) });
  await sleep(800);
  const view = html().replace(/<!--.*?-->/g, '').replace(/<template[^>]*><\/template>/g, '');
  out(`${label}: DOM after hydration:`, view, '| onRecoverableError calls:', recoverable.length);
  side = 'server';
}

(async () => {
  const errors = [];
  const serverHtml = await ssr(<App />, errors);
  out('SERVER onError:', errors);
  out('SERVER HTML has fallback:', serverHtml.includes('<p>FALLBACK</p>'), '| has Error Boundary UI:', serverHtml.includes('BOUNDARY'));
  out('SERVER client-render marker:', /Switched to client rendering because the server rendering errored/.test(serverHtml));
  await hydrate(serverHtml, 'CLIENT retry succeeds');
  clientShouldFail = true;
  await hydrate(serverHtml, 'CLIENT retry fails too');
  dumpLogs('e12'); process.exit(0);
})();
