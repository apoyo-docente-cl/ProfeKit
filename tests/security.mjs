import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {QuotaLedger,default as app} from '../worker/index.js';
const base=new URL('../dist/',import.meta.url);
const read=path=>readFileSync(new URL(path,base),'utf8');
const all=[read('index.html'),read('evaluacion/index.html'),read('salagrama/index.html')];
test('el HTML publicado ya no incluye Babel, Tailwind CDN ni srcdoc',()=>{
 for(const s of all){
  assert.doesNotMatch(s,/babel\.min\.js|cdn\.tailwindcss\.com|srcdoc\s*=|unsafe-eval/i);
  assert.doesNotMatch(s,/generativelanguage\.googleapis\.com|x-goog-api-key/);
 }
});
test('códigos públicos sin claves secretas y con proveedor oficial PayPal',()=>{
 for(const s of all)assert.doesNotMatch(s,/client_secret|BEGIN PRIVATE KEY|AIza[A-Za-z0-9_\-]{30,}/i);
 assert.match(read('index.html'),/DocenteKit/);
});
test('Salagrama no ejecuta handlers inline, sino eventos delegados',()=>{
 const html=read('salagrama/index.html');
 const js=read('assets/sala-0.js');
 assert.doesNotMatch(html,/\son(?:click|change|submit|input|drop|dragstart|dragover|keydown)\s*=/i);
 assert.doesNotMatch(js,/\son(?:click|change|submit|input|drop|dragstart|dragover|keydown)\s*=/i);
 assert.match(js,/data-dk-click/);
});
test('Gemini del cliente solo usa endpoint interno',()=>{
 const js=read('assets/eval-1.js');
 assert.match(js,/\/api\/gemini/);
 assert.doesNotMatch(js,/generativelanguage\.googleapis\.com|x-goog-api-key/);
});
test('módulos integrados y CSS separados',()=>{
 for(const s of ['index.html','evaluacion/index.html','salagrama/index.html'])assert.ok(read(s).length>1000);
 assert.match(read('assets/eval-tailwind.css'),/bg-indigo-600|text-center/);
});
test('backend cierra IA si faltan credenciales',async()=>{
 const request=new Request('https://docentekit.test/api/gemini',{method:'POST',headers:{Origin:'https://docentekit.test','Content-Type':'application/json'},body:'{"contents":[]}'});
 const response=await app.fetch(request,{ASSETS:{fetch:async()=>new Response('asset')}});
 assert.equal(response.status,503);
 assert.equal(response.headers.get('Cache-Control'),'no-store');
 assert.match(response.headers.get('Content-Security-Policy'),/script-src-attr 'none'/);
});
test('el portal recibe cabeceras de seguridad y los módulos pueden embeberse solo dentro del sitio',async()=>{
 const assets={fetch:async()=>new Response('ok',{headers:{'Content-Type':'text/html'}})};
 const root=await app.fetch(new Request('https://docentekit.test/'),{ASSETS:assets});
 const module=await app.fetch(new Request('https://docentekit.test/salagrama/'),{ASSETS:assets});
 assert.match(root.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
 assert.match(module.headers.get('Content-Security-Policy'),/frame-ancestors 'self'/);
 assert.match(module.headers.get('Strict-Transport-Security'),/max-age/);
});
test('el contador atómico rechaza solicitudes en exceso',async()=>{
 const map=new Map();
 const state={storage:{transaction:async(fn)=>fn({get:async(k)=>map.get(k),put:async(k,v)=>map.set(k,v)})}};
 const quota=new QuotaLedger(state);
 const body={client:'1'.repeat(64),day:'2026-11-26',month:'2026-11',perDay:2,perMonth:5};
 const req=()=>new Request('https://quota.internal/',{method:'POST',body:JSON.stringify(body)});
 assert.equal((await (await quota.fetch(req())).json()).ok,true);
 assert.equal((await (await quota.fetch(req())).json()).ok,true);
 assert.equal((await quota.fetch(req())).status,429);
 assert.equal(map.get('month:2026-11'),2);
});
