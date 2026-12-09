const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { pretendToBeVisual: true });
global.window = dom.window; global.document = dom.window.document;
global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
global.IS_REACT_ACT_ENVIRONMENT = false;
const logs = [];
for (const k of ['error','warn','log']) {
  const orig = console[k];
  console[k] = (...a) => { logs.push(`[console.${k}] ` + a.map(x => (x && x.message) ? x.message : String(x)).join(' ').slice(0, 400)); };
  console['_'+k] = orig;
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function html() { return document.getElementById('root').innerHTML; }
function out(...a) { console._log(...a); }
function dumpLogs(label) { const uniq = [...new Set(logs)]; out(`--- ${label} console (${logs.length} msgs, ${uniq.length} unique) ---`); uniq.forEach(l => out(l)); logs.length = 0; }
module.exports = { sleep, html, out, dumpLogs, logs };
