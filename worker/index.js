/**
 * DocenteKit Workers — static assets + Gemini proxy.
 * The real Gemini key only exists as a Cloudflare secret.
 * No student data is stored or logged here. Only hashed usage counters are kept.
 */
const asJSON = (object,status=200,more={}) => new Response(JSON.stringify(object), {
  status, headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff', ...more}
});
const deny = (message,status) => asJSON({error:{message}},status);
const idDigest = async (text) => {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash)).map(x=>x.toString(16).padStart(2,'0')).join('');
};
const equal = (left,right) => {
  // Code length is deliberately not returned to caller. Do a constant amount of compare work.
  const a=new TextEncoder().encode(left),b=new TextEncoder().encode(right);
  let differences=a.length^b.length;
  for(let i=0;i<256;i++) differences|=(a[i]||0)^(b[i]||0);
  return differences===0;
};
const numericLimit=(x,defaultValue,max)=>{
  const n=Number.parseInt(x||'',10);
  return Number.isInteger(n)&&n>0?Math.min(n,max):defaultValue;
};
const utc = () => new Date().toISOString();

export class QuotaLedger {
  constructor(state){this.state=state;}
  async fetch(request){
    if(request.method!=='POST') return deny('Método no permitido.',405);
    const {client,day,month,perDay,perMonth} = await request.json();
    if(!/^[a-f0-9]{64}$/.test(client)||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!/^\d{4}-\d{2}$/.test(month))return deny('Solicitud inválida.',400);
    // All budget accounting is serialized and transactional within one Durable Object.
    const outcome=await this.state.storage.transaction(async(tx)=>{
      const userKey=`day:${day}:${client}`, monthKey=`month:${month}`;
      const [dayCount,monthCount]=await Promise.all([tx.get(userKey),tx.get(monthKey)]);
      if((dayCount||0)>=perDay)return {ok:false,status:429,message:'Alcanzaste el límite diario de generación con IA. Inténtalo mañana.'};
      if((monthCount||0)>=perMonth)return {ok:false,status:429,message:'El presupuesto mensual de IA de DocenteKit se ha agotado.'};
      await tx.put(userKey,(dayCount||0)+1);
      await tx.put(monthKey,(monthCount||0)+1);
      return {ok:true};
    });
    return asJSON(outcome,outcome.status||200);
  }
}

const securityHeaders = (pathname) => {
  const module=pathname.startsWith('/evaluacion/')||pathname.startsWith('/salagrama/');
  const pay='https://www.paypal.com https://*.paypal.com https://www.paypalobjects.com';
  const csp = [
    "default-src 'none'",
    `script-src 'self' ${pay}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://demre.cl https://www.demre.cl https://*.paypal.com https://www.paypalobjects.com",
    "worker-src 'self' blob:",
    `frame-src 'self' blob: ${pay}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self' https://www.paypal.com",
    `frame-ancestors ${module?"'self'":"'none'"}`,
    "upgrade-insecure-requests"
  ].join('; ');
  return {
    'Content-Security-Policy':csp,
    'Referrer-Policy':'no-referrer',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(self)',
    'Cross-Origin-Opener-Policy':'same-origin-allow-popups',
    'X-Content-Type-Options':'nosniff',
    'X-Frame-Options':module?'SAMEORIGIN':'DENY',
    'Strict-Transport-Security':'max-age=31536000; includeSubDomains'
  };
};

async function proxyGemini(request, env, endpoint){
  if(request.method!=='POST')return deny('Método no permitido.',405);
  if(!env.GEMINI_API_KEY||!env.AI_ACCESS_CODE||!env.QUOTA_SALT)return deny('El administrador debe configurar la IA de DocenteKit en el servidor.',503);
  const origin=request.headers.get('Origin');
  if(origin!==endpoint.origin)return deny('Origen no autorizado.',403);
  if(request.headers.get('Sec-Fetch-Site')==='cross-site')return deny('Solicitud no autorizada.',403);
  if(!equal(request.headers.get('x-docentekit-acceso')||'',env.AI_ACCESS_CODE))return deny('Código de acceso a IA incorrecto.',401);
  if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return deny('Solo se admite JSON.',415);
  if(Number(request.headers.get('content-length')||0)>190*1024)return deny('La solicitud supera el límite permitido.',413);
  const raw=await request.text();
  if(raw.length>190*1024)return deny('La solicitud supera el límite permitido.',413);
  let data;
  try{data=JSON.parse(raw);}catch{return deny('JSON inválido.',400);}
  if(!data||!Array.isArray(data.contents)||data.contents.length<1||data.contents.length>12)return deny('Petición de IA inválida.',400);
  const texts=[];
  for(const entry of data.contents){
    if(!entry||!Array.isArray(entry.parts)||entry.parts.length<1||entry.parts.length>12)return deny('Estructura IA no admitida.',400);
    for(const part of entry.parts){if(typeof part?.text!=='string')return deny('Solo se admite texto.',400);texts.push(part.text);}
  }
  if(!texts.length||texts.join('').length>125000)return deny('La solicitud de IA es demasiado grande.',413);
  if(data.systemInstruction){
    if(!Array.isArray(data.systemInstruction.parts)||data.systemInstruction.parts.some(p=>typeof p?.text!=='string')||JSON.stringify(data.systemInstruction).length>15000)return deny('Instrucciones IA inválidas.',400);
  }
  const config = data.generationConfig||{};
  if(config&&typeof config!=='object')return deny('Configuración IA inválida.',400);
  const generationConfig={...config};
  generationConfig.maxOutputTokens=Math.min(Math.max(256,numericLimit(config.maxOutputTokens,8192,16000)),16000);
  generationConfig.temperature=Math.max(0,Math.min(1,typeof config.temperature==='number'?config.temperature:0.65));
  if(![undefined,'application/json','text/plain'].includes(generationConfig.responseMimeType))return deny('Formato IA no permitido.',400);
  // Never trust a caller-supplied model, URL, key, IP, or quota.
  const clientIP=request.headers.get('CF-Connecting-IP')||'unknown';
  const clientHash=await idDigest(env.QUOTA_SALT+':'+clientIP);
  const when=utc();
  const limits={client:clientHash,day:when.slice(0,10),month:when.slice(0,7),perDay:numericLimit(env.AI_REQUESTS_PER_IP_DAY,12,500),perMonth:numericLimit(env.AI_MONTHLY_MAX_REQUESTS,600,50000)};
  const ledger=env.AI_QUOTA.get(env.AI_QUOTA.idFromName('docentekit-ai-global-budget'));
  const checked=await ledger.fetch('https://quota.internal/check',{method:'POST',body:JSON.stringify(limits),headers:{'Content-Type':'application/json'}});
  const check=await checked.json();
  if(!check.ok)return deny(check.message||'Límite de IA alcanzado.',check.status||429);
  let reply;
  try{
    reply=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',{
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':env.GEMINI_API_KEY},
      body:JSON.stringify({contents:data.contents, ...(data.systemInstruction?{systemInstruction:data.systemInstruction}:{}),generationConfig}),
      signal:AbortSignal.timeout(100000)
    });
  }catch{return deny('La conexión con el servicio de IA no está disponible.',502);}
  if(!reply.ok){
    const status=reply.status===429?429:reply.status===503?503:502;
    return deny(status===429?'El servicio de IA alcanzó su límite temporal.':status===503?'El servicio de IA no está disponible en este momento.':'No se pudo completar la solicitud de IA.',status);
  }
  const answer=await reply.text();
  if(answer.length>1_600_000)return deny('La respuesta del servicio de IA supera el tamaño permitido.',502);
  return new Response(answer,{status:200,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==='/api/gemini'){
      const answer=await proxyGemini(request,env,url);
      const headers=new Headers(answer.headers);
      for(const [key,val] of Object.entries(securityHeaders('/api/')))headers.set(key,val);
      return new Response(answer.body,{status:answer.status,headers});
    }
    if(url.pathname.startsWith('/api/'))return deny('No encontrado.',404);
    if(!['GET','HEAD'].includes(request.method))return deny('Método no permitido.',405);
    const response=await env.ASSETS.fetch(request);
    const headers=new Headers(response.headers);
    for(const [key,value] of Object.entries(securityHeaders(url.pathname)))headers.set(key,value);
    if(response.headers.get('Content-Type')?.includes('text/html'))headers.set('Cache-Control','no-store');
    else headers.set('Cache-Control','public, max-age=3600, must-revalidate');
    return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  }
};
