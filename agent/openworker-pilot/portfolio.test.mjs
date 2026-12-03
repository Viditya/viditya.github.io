import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parsePortfolio,startPilot } from './portfolio.mjs';

test('citation mapping rejects unknown IDs and extra fields', () => {
  const x = parsePortfolio('{"answer":"Limits are documented.","source_ids":["retry","retry"],"next_question":""}');
  assert.deepEqual(x.source_ids, ['retry']);
  assert.equal(x.sources[0].url,'https://viditya.github.io/kalki.html');
  assert.throws(()=>parsePortfolio('{"answer":"A claim","source_ids":["unknown"],"next_question":""}'));
  assert.throws(()=>parsePortfolio('{"answer":"A claim","source_ids":[],"next_question":"","url":"not allowed"}'));
});
test('pilot will never configure a remote or credential-bearing endpoint', async () => {
  await assert.rejects(startPilot({stateDir:'/unused',baseUrl:'https://example.invalid/v1'}),/loopback/);
  await assert.rejects(startPilot({stateDir:'/unused',baseUrl:'http://name:secret@127.0.0.1:1234/v1'}),/loopback/);
});
test('real SDK and Rust process: local completion, separate sessions, no tools', {timeout:30000}, async t => {
  const fixture = {answer:'A pending reservation rejects retries, and exactly-once external delivery is unproven.',source_ids:['retry'],next_question:''};
  const requests = [];
  const server = createServer(async (req,res) => {
    try {
      const chunks=[];
      for await (const chunk of req) chunks.push(chunk);
      requests.push({path:req.url,input:JSON.parse(Buffer.concat(chunks))});
      res.writeHead(200, {'Content-Type':'text/event-stream'});
      const content=JSON.stringify(fixture);
      for (const [delta,finish_reason] of [[{role:'assistant',content:content.slice(0,24)},null],[{content:content.slice(24)},'stop']])
        res.write('data: '+JSON.stringify({id:'fixture',choices:[{index:0,delta,finish_reason}]})+'\n\n');
      res.end('data: [DONE]\n\n');
    } catch { res.statusCode=500;res.end(); }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const dir=await mkdtemp(join(tmpdir(),'portfolio-ow-'));
  let runner;
  t.after(async()=>{await runner?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true});});
  runner=await startPilot({stateDir:dir,baseUrl:'http://127.0.0.1:'+server.address().port+'/v1'});
  assert.equal((await runner.ask('Visitor A private-session marker: does KALKI retry?')).answer,fixture.answer);
  assert.equal((await runner.ask('Visitor B: how is external retry handled?')).sources[0].id,'retry');
  await assert.rejects(runner.ask('x'.repeat(1501)),/invalid question/);
  assert.equal(requests.length,2);
  assert.match(JSON.stringify(requests[0].input),/private-session marker/);
  assert.doesNotMatch(JSON.stringify(requests[1].input),/private-session marker/);
  for(const {path,input} of requests){
    assert.equal(path,'/v1/chat/completions');
    assert.deepEqual(input.tools??[],[]);
    assert.equal(input.stream,true);
  }
});
