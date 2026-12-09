// use(browser()): server HTML, then hydration in jsdom. Reports what the browser side does.
const { sleep, html, out, dumpLogs } = require('./harness.js');
const React = require('react'); const { use, Suspense } = React;
const { browser } = require('react-dom');
const { hydrateRoot } = require('react-dom/client');
const { renderToPipeableStream } = require('react-dom/server');
const { Writable } = require('stream');
function ssr(el){ return new Promise(resolve=>{ let b=''; const w=new Writable({write(c,_,cb){b+=c;cb();},final(cb){cb();resolve(b);}}); const s=renderToPipeableStream(el,{onAllReady(){s.pipe(w);},onShellError(e){resolve('SHELL ERROR: '+e.message);},onError(){}}); }); }
let returned = 'not called';
function Badge(){ returned = String(use(browser('Reads window size.'))); return <p>client content</p>; }
const App = () => <Suspense fallback={<p>fallback</p>}><Badge /></Suspense>;
(async()=>{
  const serverHtml = await ssr(<App />);
  out('server HTML contains fallback:', serverHtml.includes('<p>fallback</p>'), '| contains client content:', serverHtml.includes('client content'));
  document.getElementById('root').innerHTML = serverHtml;
  const recoverable = [];
  hydrateRoot(document.getElementById('root'), <App />, { onRecoverableError: (e) => recoverable.push(e.message.slice(0, 100)) });
  await sleep(1000);
  out('after hydration:', html().replace(/<!--.*?-->/g, '').replace(/<template[^>]*><\/template>/, ''));
  out('use(browser()) returned in the browser:', returned);
  out('onRecoverableError calls:', recoverable.length, recoverable);
  dumpLogs('e11'); process.exit(0);
})();
