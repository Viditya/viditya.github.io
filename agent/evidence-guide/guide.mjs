import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

export function prepare(cards,sources){
  const byId=new Map(sources.map(s=>[s.id,s]));
  if(byId.size!==sources.length) throw Error('duplicate source ID');
  const seen=new Set();
  return cards.map(c=>{
    const s=byId.get(c.id);
    if(!s || c.pin!==createHash('sha256').update(JSON.stringify([s.id,s.title,s.url,s.content])).digest('hex')) throw Error('source changed: '+c.id);
    if(!Array.isArray(c.quotes)||!c.quotes.length||c.quotes.some(q=>!q||!s.content.includes(q))) throw Error('unsupported excerpt');
    const aliases=[c.en,c.hi,...c.aliases].map(normalize);
    for(const a of aliases){if(!a||seen.has(a)) throw Error('ambiguous alias'); seen.add(a)}
    return {id:s.id,title:s.title,url:s.url,en:c.en,hi:c.hi,aliases,english:c.quotes.join(' '),hindi:c.hindi};
  });
}
// Only superficial punctuation and case may change. Never drop negation, qualifiers or extra clauses.
export function normalize(q){return typeof q==='string' && q.length<=1200 ? q.normalize('NFC').toLowerCase().replace(/[?!।]+$/u,'').trim().replace(/\s+/gu,' ').replace(/[?!।]+$/u,'').trim():''}
export function answer(cards,q,lang){
  const key=normalize(q);
  const c=key && cards.find(c=>c.aliases.includes(key));
  if(!c) return {status:'not_verified',answer:lang==='hi'?'इस सवाल का जाँचा हुआ जवाब अभी उपलब्ध नहीं है। नीचे दिए किसी सवाल को चुनें।':'No reviewed answer for that wording. Choose one of the questions below.',sources:[]};
  return {status:'verified_excerpt',answer:lang==='hi'?c.hindi:c.english,sources:[{id:c.id,title:c.title,url:c.url}]};
}
function browser(cards){
  let lang='en';
  const $=id=>document.getElementById(id);
  const show=q=>{
    const r=answer(cards,q,lang);
    $('answer').textContent=r.answer;
    $('links').replaceChildren(...r.sources.map(s=>{const a=document.createElement('a');a.href=s.url;a.textContent=s.title;a.rel='noopener noreferrer';return a;}));
    $('result').dataset.status=r.status;
  };
  function refresh(){
    document.documentElement.lang=lang;
    $('title').textContent=lang==='hi'?'Viditya के प्रोजेक्ट के सबूत':'What did Viditya actually test?';
    $('intro').textContent=lang==='hi'?'जाँचा हुआ जवाब देखें। लॉगिन या AI क्रेडिट नहीं चाहिए।':'Ask a reviewed question. No sign-in, model call or saved conversation.';
    $('label').textContent=lang==='hi'?'आपका सवाल':'Your question';
    $('ask').textContent=lang==='hi'?'पूछें':'Ask';
    $('topics').replaceChildren(...cards.map(c=>{
      const b=document.createElement('button');b.type='button';b.textContent=c[lang];b.dataset.card=c.id;
      b.onclick=()=>{$('q').value=c[lang];show(c[lang]);};return b;
    }));
    $('q').value='';$('links').replaceChildren();$('answer').textContent='';$('result').dataset.status='';
  }
  $('form').onsubmit=e=>{e.preventDefault();show($('q').value);};
  $('lang').onchange=()=>{lang=$('lang').value==='hi'?'hi':'en';refresh()};
  refresh();
}
export async function build(){
  const read=async name=>JSON.parse(await readFile(new URL(name,import.meta.url),'utf8'));
  const cards=prepare(await read('./cards.json'),await read('../openworker-pilot/sources.json'));
  const data=JSON.stringify(cards).replaceAll('<','\\u003c');
  const js=[normalize.toString(),answer.toString(),browser.toString(),'browser('+data+');'].join('\n');
  const digest=createHash('sha256').update(js).digest('base64');
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'sha256-'+digest+'\'; style-src \'unsafe-inline\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'"><title>Portfolio Evidence Guide</title><style>body{font:17px/1.5 system-ui;background:#101919;color:#f4faf7;margin:auto;max-width:42rem;padding:1rem}h1{line-height:1.15}button,input,select{font:inherit;border:1px solid #718d86;padding:.65rem;border-radius:.6rem}input{box-sizing:border-box;width:100%}button,select{background:#d5f2d2;color:#102521;cursor:pointer;margin:.3rem .2rem .3rem 0}#topics button{display:block;text-align:left}section{margin:1.1rem 0}a{color:#aeefc1}:focus-visible{outline:3px solid #f4de92}label{display:block}</style><main><label>Language / भाषा <select id="lang"><option value="en">English</option><option value="hi">हिन्दी</option></select></label><h1 id="title"></h1><p id="intro"></p><form id="form"><label id="label" for="q"></label><input id="q" maxlength="1200" required><button id="ask"></button></form><section id="result" aria-live="polite"><p id="answer"></p><div id="links"></div></section><section id="topics"></section><noscript>Enable JavaScript to use this offline guide.</noscript></main><script>'+js+'</script></html>';
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  await writeFile(process.argv[2]||'Portfolio-Evidence-Guide.html',await build());
}
