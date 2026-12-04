import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
test('offline HTML in headless Chrome: tap, Hindi switch, abstain, no web requests',{timeout:35000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'evidence-chrome-'));
  const child=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
  const dead=new Promise(resolve=>{child.once('error',resolve);child.once('exit',resolve)});
  let ws;
  t.after(async()=>{ws?.close();child.kill();await dead;await rm(dir,{recursive:true,force:true,maxRetries:3})});
  const endpoint=await Promise.race([new Promise(resolve=>{let log='';child.stderr.on('data',d=>{log=(log+d).slice(-8000);const m=log.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+)/);if(m) resolve(m[1].replace('ws:','http:'));})}),dead.then(()=>{throw Error('Chrome unavailable')})]);
  const pages=await(await fetch(endpoint+'/json/list')).json();
  ws=new WebSocket(pages.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;});
  let serial=0;const pending=new Map(),net=[];
  ws.onmessage=e=>{const j=JSON.parse(e.data);if(j.method==='Network.requestWillBeSent')net.push(j.params.request.url);
    if(!j.id) return;const p=pending.get(j.id);if(!p)return;pending.delete(j.id);j.error?p[1](Error(j.error.message)):p[0](j.result)};
  const cmd=(method,params={})=>new Promise((ok,fail)=>{const id=++serial;pending.set(id,[ok,fail]);ws.send(JSON.stringify({id,method,params}))});
  async function evaluate(expression){const r=await cmd('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails) throw Error(r.exceptionDetails.text);return r.result.value;}
  await cmd('Network.enable');await cmd('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await cmd('Page.navigate',{url:pathToFileURL(resolve('Portfolio-Evidence-Guide.html')).href});
  for(let i=0;i<120;i++){if(await evaluate('document.querySelectorAll("#topics button").length===3'))break;await sleep(50)}
  assert.equal(await evaluate('document.querySelectorAll("#topics button").length'),3);
  await evaluate('document.querySelector("button[data-card=retry]").click()');
  assert.match(await evaluate('document.querySelector("#answer").textContent'),/unproven/);
  assert.equal(await evaluate('document.querySelector("#links a").href'),'https://viditya.github.io/kalki.html');
  await evaluate("let lang=document.querySelector('#lang');lang.value='hi';lang.dispatchEvent(new Event('change'));document.querySelector('button[data-card=benchmark]').click()");
  assert.match(await evaluate('document.querySelector("#answer").textContent'),/नहीं/);
  await evaluate("document.querySelector('#q').value='What are confirmed client savings?';document.querySelector('#ask').click()");
  assert.equal(await evaluate('document.querySelector("#result").dataset.status'),'not_verified');
  assert.equal(await evaluate('document.querySelectorAll("#links a").length'),0);
  assert.deepEqual(net.filter(url=>/^https?:/.test(url)),[]);
});