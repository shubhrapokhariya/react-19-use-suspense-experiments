// The article's final example, run as written: SSR (skeleton only, getUser never runs), then hydrate, load, refresh, retry.
const { sleep, html, out, dumpLogs } = require('./harness.js');
const React = require('react');
const { Suspense, use, useState, useTransition, act } = React;
const { browser } = require('react-dom');
const { hydrateRoot } = require('react-dom/client');
const { renderToPipeableStream } = require('react-dom/server');
const { ErrorBoundary } = require('react-error-boundary');
const { Writable } = require('stream');
const { getCached, invalidate } = require('./lib/promiseCache.cjs');
let calls = 0, failNext = false;
const getUser = (id) => getCached('user:' + id, () => { calls++; return new Promise((res, rej) => setTimeout(() => failNext ? (failNext = false, rej(new Error('503'))) : res({ name: 'Ada', email: 'ada@example.com' }), 100)); });
const refetchUser = (id) => { invalidate('user:' + id); return getUser(id); };

function ProfilePage({ userId }) {
  return (<Suspense fallback={<ProfileSkeleton />}><Profile userId={userId} /></Suspense>);
}
function Profile({ userId }) {
  use(browser('Profile data is fetched in the browser.'));
  const [userPromise, setUserPromise] = useState(() => getUser(userId));
  const [isPending, startTransition] = useTransition();
  function reload() { startTransition(() => { setUserPromise(refetchUser(userId)); }); }
  return (
    <section aria-busy={isPending}>
      <button id="reload" onClick={reload} disabled={isPending}>{isPending ? 'Refreshing…' : 'Refresh'}</button>
      <ErrorBoundary resetKeys={[userPromise]} fallbackRender={() => (<div role="alert"><p>Couldn't load this profile.</p><button id="retry" onClick={reload}>Try again</button></div>)}>
        <Suspense fallback={<ProfileSkeleton />}><ProfileCard userPromise={userPromise} dimmed={isPending} /></Suspense>
      </ErrorBoundary>
    </section>
  );
}
function ProfileCard({ userPromise, dimmed }) { const user = use(userPromise); return (<article style={{ opacity: dimmed ? 0.6 : 1 }}><h2>{user.name}</h2><p>{user.email}</p></article>); }
function ProfileSkeleton() { return <div className="skeleton" aria-label="Loading profile" />; }

function ssr(el){ return new Promise(resolve=>{ let b=''; const w=new Writable({write(c,_,cb){b+=c;cb();},final(cb){cb();resolve(b);}}); const s=renderToPipeableStream(el,{onAllReady(){s.pipe(w);},onShellError(e){resolve('SHELL ERROR: '+e.message);},onError(){}}); }); }
(async()=>{
  const serverHtml = await ssr(<ProfilePage userId="1" />);
  out('server: skeleton only:', serverHtml.includes('skeleton') && !serverHtml.includes('Ada'), '| getUser calls on server:', calls);
  document.getElementById('root').innerHTML = serverHtml;
  const recoverable = [];
  await act(async () => { hydrateRoot(document.getElementById('root'), <ProfilePage userId="1" />, { onRecoverableError: (e) => recoverable.push(e.message.slice(0, 80)) }); });
  await act(async () => { await sleep(500); });
  out('after hydration + load:', html().includes('Ada'), '| requests:', calls, '| onRecoverableError:', recoverable.length);
  await act(async () => { document.getElementById('reload').click(); });
  await act(async () => { await sleep(40); });
  out('refresh 40ms in, old data still visible:', html().includes('Ada'), '| button text:', document.getElementById('reload').textContent);
  await act(async () => { await sleep(300); });
  out('refresh settled, requests:', calls);
  failNext = true;
  await act(async () => { document.getElementById('reload').click(); });
  await act(async () => { await sleep(300); });
  out('after failed refresh:', /Couldn't load/.test(html()) ? 'error UI' : html().slice(0, 80));
  await act(async () => { document.getElementById('retry').click(); });
  await act(async () => { await sleep(400); });
  out('after retry:', html().includes('Ada') ? 'Ada rendered' : html().slice(0, 100), '| requests:', calls);
  process.exit(0);
})();
