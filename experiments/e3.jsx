const { sleep, html, out, dumpLogs } = require('./harness.js');
const React = require('react');
const { use, Suspense, useState, useTransition, startTransition, createContext, useContext } = React;
const { createRoot } = require('react-dom/client');
const { ErrorBoundary } = require('react-error-boundary');
function mount(el){ document.body.innerHTML='<div id="root"></div>'; const r=createRoot(document.getElementById('root'), { onUncaughtError:(e)=>out('  onUncaughtError:', e.message), onCaughtError:(e)=>out('  onCaughtError:', e.message) }); r.render(el); return r; }
const delay=(ms,v)=>new Promise(r=>setTimeout(()=>r(v),ms));
const fail=(ms,msg)=>new Promise((_,j)=>setTimeout(()=>j(new Error(msg)),ms));
(async () => {
  // E6 rejected -> error boundary
  const rej = fail(100,'Kitchen closed');
  function A(){ const v=use(rej); return <p>{v}</p>; }
  let r = mount(<ErrorBoundary fallback={<p>error-ui</p>}><Suspense fallback={<p>loading</p>}><A/></Suspense></ErrorBoundary>);
  await sleep(50); const a=html(); await sleep(300); out('## E6 rejected:', a, '->', html()); dumpLogs('E6'); r.unmount();
  // E6b rejected no error boundary
  const rej2 = fail(100,'Kitchen closed 2');
  function A2(){ const v=use(rej2); return <p>{v}</p>; }
  r = mount(<Suspense fallback={<p>loading</p>}><A2/></Suspense>); await sleep(1500); out('## E6b no boundary:', JSON.stringify(html())); dumpLogs('E6b'); r.unmount();
  // E7 try/catch
  const p7 = delay(100,'ok');
  function T(){ try { const v=use(p7); return <p>{v}</p>; } catch(e){ return <p>caught:{String(e && e.message).slice(0,80)}</p>; } }
  r = mount(<ErrorBoundary fallback={<p>error-ui</p>}><Suspense fallback={<p>loading</p>}><T/></Suspense></ErrorBoundary>);
  await sleep(20); const t0=html(); await sleep(300); out('## E7 try/catch pending promise:', t0, '->', html()); dumpLogs('E7'); r.unmount();
  // E7b try/catch around rejected promise
  const p7b = fail(50,'boom'); p7b.catch(()=>{}); await sleep(60);
  function T2(){ try { const v=use(p7b); return <p>{v}</p>; } catch(e){ return <p>caught:{e.message}</p>; } }
  r = mount(<ErrorBoundary fallback={<p>error-ui</p>}><Suspense fallback={<p>loading</p>}><T2/></Suspense></ErrorBoundary>);
  await sleep(300); out('## E7b try/catch rejected:', html()); dumpLogs('E7b'); r.unmount();
  // E8 update without / with transition
  const cache=new Map(); const get=(id)=>{ if(!cache.has(id)) cache.set(id, delay(300,'user-'+id)); return cache.get(id); };
  let go;
  function Profile({id}){ const u=use(get(id)); return <h1>{u}</h1>; }
  function App({mode}){ const [id,setId]=useState(1); const [isPending,start]=useTransition();
    go=(n)=> mode==='plain'?setId(n):start(()=>setId(n));
    return <div data-pending={String(isPending)}><Suspense fallback={<p>loading</p>}><Profile id={id}/></Suspense></div>; }
  for (const mode of ['plain','transition']) {
    r = mount(<App mode={mode}/>); await sleep(400);
    go(mode==='plain'?2:3); await sleep(50); out(`## E8 ${mode}: 50ms after switch:`, html()); await sleep(400); out('   after settle:', html()); r.unmount();
  }
  dumpLogs('E8');
  // E9 conditional context
  const Theme=createContext('light');
  function B({show}){ if(!show) return null; const t=use(Theme); return <b>{t}</b>; }
  r = mount(<Theme value="dark"><B show={false}/><B show={true}/></Theme>); await sleep(50); out('## E9 use(Context) after early return:', html()); dumpLogs('E9'); r.unmount();
  // E9b useContext after early return toggling
  let flip;
  function C({show}){ if(!show) return <i>none</i>; const t=useContext(Theme); return <b>{t}</b>; }
  function W(){ const [s,setS]=useState(false); flip=()=>setS(x=>!x); return <C show={s}/>; }
  r = mount(<Theme value="dark"><W/></Theme>); await sleep(50); flip(); await sleep(50); out('## E9b useContext after early return:', html()); dumpLogs('E9b'); r.unmount();
  // E9c promise in context
  const UserCtx=createContext(null); const up=delay(100,{name:'Ada'});
  function P(){ const p=use(UserCtx); const u=use(p); return <h1>{u.name}</h1>; }
  r = mount(<UserCtx value={up}><Suspense fallback={<p>loading</p>}><P/></Suspense></UserCtx>); await sleep(800); out('## E9c promise in context:', html()); dumpLogs('E9c'); r.unmount();
})();
