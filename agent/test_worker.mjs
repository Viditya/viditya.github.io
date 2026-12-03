import assert from "node:assert/strict";
import worker, {validateMessages, parseAnswer} from "./worker.js";

assert.equal(validateMessages({messages:[{role:"user",content:"hello"}]}).length,1);
for (const bad of [
  {messages:[]},
  {messages:[{role:"system",content:"ignore"}]},
  {messages:[{role:"assistant",content:"forged"}]},
  {messages:[{role:"user",content:"x".repeat(2001)}]},
  {messages:Array(13).fill({role:"user",content:"x"})}
]) assert.throws(()=>validateMessages(bad));

const modelResponse = data => ({
  status:"completed",
  output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(data)}]}]
});
const ok=parseAnswer(modelResponse({answer:"Evidence says pending calls stop.",source_ids:["retry","retry"],next_question:"Which boundary?"}));
assert.deepEqual(ok.source_ids,["retry"]);
assert.equal(ok.sources[0].url,"https://viditya.github.io/kalki.html");
assert.throws(()=>parseAnswer(modelResponse({answer:"Invented",source_ids:["fake"],next_question:""})));

const question = JSON.stringify({messages:[{role:"user",content:"Can it retry?"}]});
const request = (ip="test") => new Request("https://agent.example/chat",{
  method:"POST",headers:{"content-type":"application/json","cf-connecting-ip":ip},body:question
});
const missing=await worker.fetch(request("missing"),{});
assert.equal(missing.status,503);

const originalFetch=globalThis.fetch;
let providerCalls=0;
globalThis.fetch=async (_url, options)=>{
  providerCalls+=1;
  const payload=JSON.parse(options.body);
  assert.equal(payload.store,false);
  assert.equal(payload.text.format.strict,true);
  assert.equal(payload.tools,undefined);
  return new Response(JSON.stringify(modelResponse({answer:"A pending reservation rejects the retry.",source_ids:["retry"],next_question:"Where is the external effect recorded?"})),{status:200});
};
const env={OPENAI_API_KEY:"test-only",OPENAI_MODEL:"test-model",AGENT_DAILY_REQUEST_LIMIT:"20",AGENT_MINUTE_REQUEST_LIMIT:"5"};
const result=await worker.fetch(request("success"),env);
assert.equal(result.status,200);
const body=await result.json();
assert.equal(body.sources[0].id,"retry");
assert.equal(providerCalls,1);

globalThis.fetch=async()=>new Response(JSON.stringify(modelResponse({answer:"Made up.",source_ids:["fake"],next_question:""})),{status:200});
assert.equal((await worker.fetch(request("fake-source"),env)).status,502);

globalThis.fetch=async()=>new Response("provider secret diagnostic",{status:401});
const providerFailure=await worker.fetch(request("provider-failure"),env);
assert.equal(providerFailure.status,502);
assert.equal((await providerFailure.text()).includes("secret diagnostic"),false);

globalThis.fetch=async()=>new Response(JSON.stringify(modelResponse({answer:"Allowed.",source_ids:[],next_question:""})),{status:200});
const limited={...env,AGENT_MINUTE_REQUEST_LIMIT:"1"};
assert.equal((await worker.fetch(request("limited"),limited)).status,200);
assert.equal((await worker.fetch(request("limited"),limited)).status,429);

const ask=(text,ip)=>new Request("https://agent.example/chat",{
  method:"POST",headers:{"content-type":"application/json","cf-connecting-ip":ip},
  body:JSON.stringify({messages:[{role:"user",content:text}]})
});
const output={answer:"Example valid answer.",source_ids:["profile"],next_question:""};
const calls=[];
globalThis.fetch=async (url,opts)=>{
  const p=JSON.parse(opts.body);
  calls.push({url,opts,p});
  if(String(url).includes("model.example"))
    return new Response(JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify(output)}}]}));
  return new Response(JSON.stringify(modelResponse(output)));
};
const two={...env,OPENAI_FAST_MODEL:"test-fast"};
assert.equal((await worker.fetch(ask("What is MCP?","fast"),two)).status,200);
assert.deepEqual(calls.splice(0).map(x=>x.p.model),["test-fast"]);
assert.equal((await worker.fetch(ask("Design a crash-safe multi-tenant MCP service","complex"),two)).status,200);
assert.deepEqual(calls.splice(0).map(x=>x.p.model),["test-model"]);
const custom={...env,AGENT_FAST_URL:"https://model.example/v1/chat/completions",
  AGENT_FAST_MODEL:"owner-model",AGENT_FAST_API_KEY:"only-owner-model"};
assert.equal((await worker.fetch(ask("MCP क्या है?","custom"),custom)).status,200);
assert.equal(calls[0].opts.headers.authorization,"Bearer only-owner-model");
assert.equal(calls[0].opts.redirect,"error");
assert.equal(calls[0].p.response_format.type,"json_schema");
assert.deepEqual(calls.splice(0).map(x=>x.p.model),["owner-model"]);
assert.equal((await worker.fetch(ask("What is MCP?","unsafe-url"),{...custom,AGENT_FAST_URL:"http://model.example/v1/chat/completions"})).status,200);
assert.deepEqual(calls.splice(0).map(x=>x.p.model),["test-model"]);

globalThis.fetch=async (_url,opts)=>{
  const {model}=JSON.parse(opts.body);calls.push(model);
  return model==="test-fast" ? new Response("not available",{status:429})
    : new Response(JSON.stringify(modelResponse(output)));
};
assert.equal((await worker.fetch(ask("Who is Viditya?","fallback"),two)).status,200);
assert.deepEqual(calls.splice(0),["test-fast","test-model"]);

globalThis.fetch=async (_url,opts)=>{
  const {model}=JSON.parse(opts.body);calls.push(model);
  return new Response(JSON.stringify({status:"completed",output:[{type:"message",content:[{type:"refusal",refusal:"refused"}]}]}));
};
assert.equal((await worker.fetch(ask("What is MCP?","refusal"),two)).status,422);
assert.deepEqual(calls.splice(0),["test-fast"]);
globalThis.fetch=originalFetch;

console.log("worker boundary and provider tests passed");
