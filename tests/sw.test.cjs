'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const origin = 'https://test.example';
const scope = origin + '/mijn-notities/';
function environment() {
  const handlers = {}, entries = new Map(), removed = [], fetched = [];
  let installed = [], claimed = false;
  const cache = {
    addAll: async reqs => { installed = reqs; for (const r of reqs) entries.set(r.url,'cached:' + r.url); },
    match: async req => entries.get(req.url)
  };
  const ctx = {
    URL, Request,
    self: {registration:{scope}, addEventListener:(event,fn)=>handlers[event]=fn,
      skipWaiting:async()=>{},clients:{claim:async()=>{claimed=true;}}},
    caches:{open:async()=>cache, keys:async()=>['mijn-wallet-4','mijn-notities-app-0.8','mijn-notities-app-1.0.0'],
      delete:async k=>removed.push(k)},
    fetch: async req=>{fetched.push(req.url);return 'network:' + req.url;}
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8'),ctx);
  const event = async name=>{let done;handlers[name]({waitUntil:p=>{done=p;}});await done;};
  return {event,handlers,entries,fetched,removed,get installed(){return installed;},get claimed(){return claimed;}};
}
test('installatie bewaart alle negen statische appbestanden onder eigen pad',async()=>{
  const e=environment(); await e.event('install');
  assert.equal(e.installed.length,9);
  assert.ok(e.installed.every(r=>r.url.startsWith(scope)));
  assert.ok(e.installed.some(r=>r.url===scope));
});
test('offline cache antwoord zonder netwerkverzoeken',async()=>{
  const e=environment(); await e.event('install');
  let response; e.handlers.fetch({request:new Request(scope),respondWith:p=>response=p});
  assert.equal(await response,'cached:'+scope);
  assert.equal(e.fetched.length,0);
});
test('service worker bemoeit zich niet met Wallet, andere sites of POST-verzoeken',async()=>{
  const e=environment(); let handled=0; const respondWith=()=>handled++;
  for(const request of [new Request(origin+'/mijn-wallet/'),new Request('https://elsewhere.example/'),
    new Request(scope,{method:'POST',body:'test'})]) e.handlers.fetch({request,respondWith});
  assert.equal(handled,0);
});
test('versiewissel verwijdert alleen oude cache van Mijn Notities, niet Wallet',async()=>{
  const e=environment(); await e.event('activate');
  assert.deepEqual(e.removed,['mijn-notities-app-0.8']);
  assert.ok(e.claimed);
});
