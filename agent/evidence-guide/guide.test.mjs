import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepare,answer,build} from './guide.mjs';
const read=async n=>JSON.parse(await readFile(new URL(n,import.meta.url),'utf8'));
const defs=await read('./cards.json'), sources=await read('../openworker-pilot/sources.json');
const cards=prepare(defs,sources);
for(const c of defs) test('approved question and citations: '+c.id,()=>{
  for(const q of [c.en,c.hi,...c.aliases]) for(const lang of ['en','hi']){
    const r=answer(cards,' '+q.toUpperCase()+' ',lang);
    assert.equal(r.status,'verified_excerpt');assert.equal(r.answer,lang==='hi'?c.hindi:c.quotes.join(' '));
    assert.deepEqual(r.sources.map(s=>[s.id,s.url]),[[c.id,sources.find(s=>s.id===c.id).url]]);
  }
});
test('declines unsupported, modified, mixed and oversize questions with no citation',()=>{
  for(const q of ['How much money did a real customer save?', 'Does KALKI guarantee exactly twenty deliveries?',defs[0].en+' What did his client save?', 'कितने असली ग्राहक हैं?', 'a'.repeat(1300),undefined]){
    const r=answer(cards,q,'en');assert.equal(r.status,'not_verified');assert.deepEqual(r.sources,[]);
  }
});
test('catalog rejects stale references including edits to evidence and URL',()=>{
  for(const field of ['content','title','url']) assert.throws(()=>prepare(defs,sources.map(s=>s.id==='retry'?{...s,[field]:s[field]+'x'}:s)),/source changed/);
  assert.throws(()=>prepare(defs,[...sources,sources[0]]),/duplicate/);
  assert.throws(()=>prepare([...defs,defs[0]],sources),/ambiguous/);
  assert.throws(()=>prepare([{...defs[0],quotes:['unsourced sentence']}],sources),/unsupported/);
});
test('downloadable HTML is self-contained with pinned executable bytes',async()=>{
  const html=await build(); const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const digest=createHash('sha256').update(js).digest('base64');
  assert.ok(html.includes("script-src 'sha256-"+digest+"'"));assert.ok(html.includes("connect-src 'none'"));
  assert.doesNotMatch(html,/<script\s+src|<link\s+rel="stylesheet"/);
});