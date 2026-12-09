const { out } = require('./harness.js');
const React = require('react'); const { use, Suspense, useState } = React;
const { browser } = require('react-dom');
const { renderToPipeableStream } = require('react-dom/server');
const { Writable } = require('stream');
function ssr(el){ return new Promise(resolve=>{ let b=''; const w=new Writable({write(c,_,cb){b+=c;cb();},final(cb){cb();resolve(b);}}); const s=renderToPipeableStream(el,{onAllReady(){s.pipe(w);},onShellError(e){resolve('SHELL ERROR: '+e.message);},onError(){}}); }); }
let calls=0; const getUser=()=>{calls++; return Promise.resolve({name:'x'});};
function ProfilePage({userId}){
  use(browser('Profile data is loaded from the browser.'));
  const [p]=useState(()=>getUser(userId));
  return <p>profile</p>;
}
function Bare({userId}){ const [p]=useState(()=>getUser(userId)); return <p>profile</p>; }
const strip=h=>h.replace(/<!--.*?-->/g,'');
(async()=>{
  out('bare client comp SSR:', strip(await ssr(<Bare userId="1"/>)), 'getUser calls =',calls);
  calls=0;
  out('browser() + outer Suspense:', strip(await ssr(<Suspense fallback={<p>skeleton</p>}><ProfilePage userId="1"/></Suspense>)), 'getUser calls =',calls);
  process.exit(0);
})();
