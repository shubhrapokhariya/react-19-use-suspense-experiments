const { sleep, out } = require('./harness.js');
const React = require('react'); const { use, Suspense } = React;
const { browser } = require('react-dom');
const { renderToPipeableStream } = require('react-dom/server');
const { Writable } = require('stream');
function ssr(el){ return new Promise(resolve=>{ let b=''; const w=new Writable({write(c,_,cb){b+=c;cb();},final(cb){cb();resolve(b);}}); const s=renderToPipeableStream(el,{onAllReady(){s.pipe(w);},onShellError(e){resolve('SHELL ERROR: '+e.message);},onError(){},onBrowserBailout(e){out('  bailout cause:',e.cause);}}); }); }
// own example: saved theme from localStorage (does not exist on the server)
function useSavedTheme(themeFromCookie) {
  if (themeFromCookie !== undefined) return themeFromCookie;
  use(browser('Reads the saved theme from localStorage.'));
  return localStorage.getItem('theme') ?? 'light';
}
function ThemeBadge({ themeFromCookie }) { return <p>theme: {useSavedTheme(themeFromCookie)}</p>; }
const strip=h=>h.replace(/<!--.*?-->/g,'');
(async()=>{
  global.localStorage = undefined; // proves server never touches it
  out('no cookie  ->', strip(await ssr(<Suspense fallback={<p>Loading theme…</p>}><ThemeBadge/></Suspense>)).slice(0,160));
  out('with cookie->', strip(await ssr(<Suspense fallback={<p>Loading theme…</p>}><ThemeBadge themeFromCookie="dark"/></Suspense>)).slice(0,160));
  out('no Suspense->', strip(await ssr(<ThemeBadge/>)).slice(0,160));
  process.exit(0);
})();
