'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const S = require('../store.js');
const storage = () => {
  const data = new Map();
  return { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k,v) => data.set(k,v) };
};
test('lege opslag', () => assert.deepEqual(S.load(storage()), []));
test('notities blijven bewaard en update overschrijft alleen eigen ID', () => {
  const s = storage();
  const a = {...S.create('a',1),text:'Boodschappen'};
  let ns = S.upsert([], a);
  ns = S.upsert(ns, {...S.create('b',2),text:'Bellen'});
  ns = S.upsert(ns, {...a,text:'Boodschappen\nMelk',updatedAt:3});
  S.save(s,ns);
  assert.equal(S.load(s).length,2);
  assert.equal(S.load(s).find(n=>n.id==='a').text,'Boodschappen\nMelk');
});
test('zoeken is hoofdletter- en accentongevoelig en kijkt naar volledige tekst', () => {
  const a = {...S.create('a',1),text:'Vandaag\nCafé bezoeken'};
  assert.deepEqual(S.select([a], 'CAFE'),[a]);
  assert.deepEqual(S.select([a], 'morgen'),[]);
});
test('vastgezette notities eerst, overige meest recente eerst', () => {
  const a = {...S.create('a',1),pinned:true};
  const b = S.create('b',2);
  const c = S.create('c',3);
  assert.deepEqual(S.select([b,a,c]).map(n=>n.id),['a','c','b']);
});
test('verwijderen en terugzetten', () => {
  const a=S.create('a',1), b=S.create('b',2);
  assert.deepEqual(S.remove([a,b],'a'),[b]);
  assert.deepEqual(S.upsert([b],a),[b,a]);
});
test('beschadigde data worden niet als lege opslag geïnterpreteerd', () => {
  const s=storage(); s.setItem(S.KEY,'{"notes":[]}');
  assert.throws(()=>S.load(s));
});
test('notities worden als platte tekst behandeld', () => {
  assert.deepEqual(S.preview('<script>\ntekst'),{title:'<script>',body:'tekst'});
});
