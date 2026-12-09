const { sleep, html, out, dumpLogs } = require('./harness.js');
const React = require('react'); const { Suspense } = React;
const { createRoot } = require('react-dom/client');
const { QueryClient, QueryClientProvider, useSuspenseQuery } = require('@tanstack/react-query');
let calls=0; const qc=new QueryClient();
function Profile(){ const { data } = useSuspenseQuery({ queryKey:['user',1], queryFn:()=>{calls++; return new Promise(r=>setTimeout(()=>r({name:'Ada'}),100));} }); return <h1>{data.name}</h1>; }
document.body.innerHTML='<div id="root"></div>';
createRoot(document.getElementById('root')).render(<QueryClientProvider client={qc}><Suspense fallback={<i>fb</i>}><Profile/></Suspense></QueryClientProvider>);
(async()=>{ await sleep(50); out('tanstack 50ms', html()); await sleep(600); out('tanstack later', html(), 'queryFn calls', calls); dumpLogs('tq'); })();
